require('./tracing');
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const axios = require('axios');

// Centralize request timeout policies for Backend -> Control Plane communication
axios.defaults.timeout = parseInt(process.env.AXIOS_TIMEOUT || '10000');
// Intercept all axios requests to auto-inject trace/correlation IDs if available
axios.interceptors.request.use(config => {
  // Try to grab from context if using async_hooks, or explicitly pass.
  // For now, we rely on routes to explicitly pass `req.correlationId` in headers,
  // but we enforce a global timeout policy here.
  return config;
});
const http = require('http');
const https = require('https');

const app = express();
const PORT = process.env.PORT || 3001;
const ORCHESTRATOR_URL = process.env.CONTROL_PLANE_URL || process.env.ORCHESTRATOR_URL || 'http://localhost:8081';
const PLATFORM_TENANT_ID = process.env.PLATFORM_TENANT_ID || '00000000-0000-0000-0000-000000000001';
const PLATFORM_NAMESPACE_ID = process.env.PLATFORM_NAMESPACE_ID || 'afcd4bb1-cc15-4d99-ac8b-b247a4ccf7b0';

const allowedCorsOrigins = new Set([
  'http://localhost:5173',
  'http://localhost:5174',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:5174',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:80',
  'http://localhost',
  ...(process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',').map((s) => s.trim()).filter(Boolean) : []),
]);

// Serve localized product images directly from frontend public assets when available
const path = require('path');
const fs = require('fs');
const publicAssetsDir = path.join(__dirname, '..', 'frontend', 'public');
if (fs.existsSync(publicAssetsDir)) {
  app.use('/product-images', express.static(path.join(publicAssetsDir, 'product-images')));
  app.get('/product-fallback.svg', (req, res) => {
    res.sendFile(path.join(publicAssetsDir, 'product-fallback.svg'));
  });
}

// Middleware
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedCorsOrigins.has(origin)) {
      return callback(null, true);
    }
    return callback(null, false);
  },
  credentials: true,
  exposedHeaders: ['Content-Type', 'Cache-Control'],
}));
app.use(express.json({ limit: '2mb' }));

// ---------------------------------------------------------------------------
// Observability & Reliability: Timeout Middleware
// ---------------------------------------------------------------------------
app.use((req, res, next) => {
  // Set socket timeout
  req.setTimeout(15000, () => {
    if (!res.headersSent) {
      res.status(408).json({
        status: 408,
        errorCode: 'REQUEST_TIMEOUT',
        message: 'The request took too long to process (exceeded 15s timeout).',
        details: {},
        correlationId: req.correlationId || null,
        timestamp: new Date().toISOString(),
        path: req.originalUrl
      });
    }
  });
  next();
});

const correlationIdMiddleware = require('./middleware/correlationId');
const idempotencyMiddleware = require('./middleware/idempotency');
const { deprecationMiddleware, deprecatedRoutes } = require('./middleware/deprecationMiddleware');

// Define some example deprecated routes for API Version Compatibility
deprecatedRoutes['/api/v1/legacy'] = {
  version: 'v1',
  deprecationDate: '2026-12-31',
  replacementEndpoint: '/api/v1/events'
};

app.use(correlationIdMiddleware);
app.use(deprecationMiddleware);
app.use(idempotencyMiddleware);
const { db } = require('./db');
const scheduleRetentionTask = require('./tasks/retention');
const scheduleOutboxRelay = require('./tasks/outboxRelay');

// ---------------------------------------------------------------------------
// Boot — verify dependencies
// ---------------------------------------------------------------------------
async function validateStartupDependencies() {
  try {
    if (!PLATFORM_TENANT_ID || !PLATFORM_NAMESPACE_ID) {
      console.error('\n[FATAL] Missing required environment variables: PLATFORM_TENANT_ID or PLATFORM_NAMESPACE_ID');
      console.error('Please configure your .env based on .env.example\n');
      process.exit(1);
    }

    const fs = require('fs');
    const path = require('path');
    const configPath = path.join(__dirname, 'orchestrator-config.json');
    if (!fs.existsSync(configPath)) {
      console.error('\n[FATAL] orchestrator-config.json not found!');
      console.error('Run setup-orchestrator-v2.js before starting ShopSphere.\n');
      process.exit(1);
    }
    const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    const workflowId = config.orderWorkflowV2Id || config.checkoutWorkflowId;
    if (!workflowId || !config.trackingTaskId) {
      console.error('\n[FATAL] Missing required workflow configuration in orchestrator-config.json!');
      console.error('Run setup-orchestrator-v2.js before starting ShopSphere.\n');
      process.exit(1);
    }

    // Verify DB
    try {
      db.prepare('SELECT 1').get();
      console.log('[Boot] Database validation passed.');
    } catch (e) {
      console.error(`\n[FATAL] Database validation failed: ${e.message}`);
      process.exit(1);
    }

    // Verify Orchestrator (prefer actuator health so security-enabled mode succeeds cleanly)
    try {
      const axios = require('axios');
      try {
        await axios.get(`${ORCHESTRATOR_URL}/actuator/health`, { timeout: 5000 });
      } catch (healthErr) {
        await axios.get(`${ORCHESTRATOR_URL}/api/v1/namespaces`, {
          headers: { 'X-Tenant-ID': PLATFORM_TENANT_ID },
          timeout: 5000,
        });
      }
      console.log('[Boot] Verified orchestrator configuration.');
    } catch (e) {
      console.error(`\n[FATAL] Orchestrator connectivity check failed: ${e.message}`);
      console.error('Dependency prevented startup: Orchestrator / Control Plane');
      process.exit(1);
    }
  } catch (e) {
    console.error('[Boot] Error validating startup dependencies', e);
    process.exit(1);
  }
}

// ---------------------------------------------------------------------------
// Health Checks (Liveness & Readiness)
// ---------------------------------------------------------------------------
let lastSuccessfulCheck = null;
let lastFailure = null;

app.get('/health/liveness', (req, res) => {
  res.json({ status: 'UP', timestamp: new Date().toISOString() });
});

app.get('/api/v1/health', (req, res) => {
  res.json({ status: 'UP', timestamp: new Date().toISOString() });
});

app.get('/health/readiness', async (req, res) => {
  const start = Date.now();
  try {
    // Check SQLite
    db.prepare('SELECT 1').get();
    
    // Check Orchestrator
    const axios = require('axios');
    await axios.get(`${ORCHESTRATOR_URL}/actuator/health/liveness`, {
      timeout: 3000
    });

    const latency = Date.now() - start;
    lastSuccessfulCheck = new Date().toISOString();
    
    res.json({
      status: 'UP',
      latencyMs: latency,
      lastSuccessfulCheck,
      lastFailure
    });
  } catch (err) {
    const latency = Date.now() - start;
    lastFailure = new Date().toISOString();
    res.status(503).json({
      status: 'DOWN',
      latencyMs: latency,
      lastSuccessfulCheck,
      lastFailure,
      error: err.message
    });
  }
});

// ---------------------------------------------------------------------------
// Domain Routes
// ---------------------------------------------------------------------------
const productsRouter = require('./routes/products')(db);
const cartRouter     = require('./routes/cart')(db);
const checkoutRouter = require('./routes/checkout')(db);
const cartsRouter    = require('./routes/carts')(db);
const trackingRouter = require('./routes/tracking')(db);
const sessionsRouter = require('./routes/sessions')(db);
const eventsRouter   = require('./routes/events')(db);
const ordersRouter   = require('./routes/orders')(db);
const packagingRouter = require('./routes/packaging')(db);
const deliveriesRouter = require('./routes/deliveries')(db);
const pickingRouter = require('./routes/picking')(db);
const inventoryRouter = require('./routes/inventory')(db);
const paymentsRouter = require('./routes/payments')(db);
const shipmentsRouter = require('./routes/shipments')(db);
const validationRouter = require('./routes/validation')(db);
const analyticsRouter = require('./routes/analytics')(db);
const fraudRouter = require('./routes/fraud')(db);
const authRouter = require('./routes/auth')(db);
const wishlistRouter = require('./routes/wishlist')(db);
const notificationsRouter = require('./routes/notifications')(ORCHESTRATOR_URL, PLATFORM_TENANT_ID);
const { addConnection } = require('./utils/sseTracker');
const { rateLimiter } = require('./middleware/rateLimiter');

const checkoutLimiter = rateLimiter({
  windowMs: 60 * 1000, // 1 minute
  max: 30, // limit each IP to 30 requests per windowMs
  message: 'Too many checkout requests created from this IP, please try again after a minute'
});

const eventsLimiter = rateLimiter({
  windowMs: 60 * 1000,
  max: 100, // SSE connections can be a bit more lenient but still limited
  message: 'Too many SSE connections, please try again later'
});

// ─── Public storefront APIs ────────────────────────────────────────────────
app.use('/api/v1/products', productsRouter);
app.use('/api/v1/cart', cartRouter);
app.use('/api/v1/carts', cartsRouter);
app.use('/api/v1/checkout', checkoutLimiter, checkoutRouter);
app.use('/api/v1/tracking', trackingRouter);
app.use('/api/v1/analytics', analyticsRouter);

// ─── V1 Platform APIs ─────────────────────────────────────────────────────
app.use('/api/v1/sessions', sessionsRouter);
app.use('/api/v1/auth', authRouter);
app.use('/api/v1/wishlist', wishlistRouter);
app.use('/api/v1/events', eventsLimiter, eventsRouter);
app.use('/api/v1/orders', ordersRouter);
app.use('/api/v1/packages', packagingRouter);
app.use('/api/v1/deliveries', deliveriesRouter);
app.use('/api/v1/notifications', notificationsRouter);
const searchRouter = require('./routes/search')(db);
app.use('/api/v1/search', searchRouter);

const { requireAuth, requireRole, enforceTenantBoundary } = require('./middleware/authValidator');

// ─── Internal Worker APIs ──────────────────────────────────────────────────
app.use('/internal/v1', requireAuth(db), requireRole(['WORKER', 'PLATFORM_ADMIN']), enforceTenantBoundary);
app.use('/internal/v1/packages', packagingRouter);
app.use('/internal/v1/deliveries', deliveriesRouter);
app.use('/internal/v1/inventory', inventoryRouter);
app.use('/internal/v1/fulfillment/pick', pickingRouter);
app.use('/internal/v1/payments', paymentsRouter);
app.use('/internal/v1/shipments', shipmentsRouter);
app.use('/internal/v1/validation', validationRouter);
app.use('/internal/v1/fraud', fraudRouter);

// ─── Data Integrity APIs ──────────────────────────────────────────────────
app.get('/api/v1/integrity/reports', requireAuth(db), requireRole(['PLATFORM_ADMIN', 'OPERATOR']), (req, res, next) => {
  try {
    const reports = db.prepare('SELECT reportId, status, timestamp FROM reconciliation_reports WHERE tenantId = ? ORDER BY timestamp DESC LIMIT 50').all(req.tenantId);
    res.json({ reports });
  } catch (e) {
    if (e.message.includes('no such table')) {
      res.json({ reports: [] }); // Job hasn't run yet
    } else {
      next(e);
    }
  }
});
app.post('/api/v1/integrity/reconcile', requireAuth(db), requireRole(['PLATFORM_ADMIN']), async (req, res, next) => {
  try {
    const { runReconciliation } = require('./jobs/reconciliationJob');
    await runReconciliation(db);
    res.json({ success: true });
  } catch (e) {
    next(e);
  }
});

// ─── Customers endpoint ────────────────────────────────────────────────────
app.get('/api/v1/customers/active', (req, res) => {
  const { tenantId = PLATFORM_TENANT_ID, namespaceId, status = 'ACTIVE', search, page = 0, size = 100, sort = 'lastActivityAt' } = req.query;
  
  // Cutoff for "recently meaningful sessions" (e.g., 30 mins)
  const cutoff = new Date(Date.now() - 30 * 60 * 1000).toISOString();

  let query = `
    SELECT c.customerId, c.displayName, c.maskedEmail, c.maskedPhone, c.accountType, s.sessionId, s.sessionStatus, s.lastActivityAt, s.currentPage, s.deviceType, s.browser
    FROM customers c
    INNER JOIN customer_sessions s ON c.customerId = s.customerId AND c.tenantId = s.tenantId
    WHERE c.tenantId = ?
  `;
  const params = [tenantId];

  if (status) {
    if (status === 'ACTIVE') {
      query += ` AND s.sessionStatus = 'ACTIVE' AND s.lastActivityAt >= ?`;
      params.push(cutoff);
    } else {
      query += ` AND s.sessionStatus = ?`;
      params.push(status);
    }
  }

  if (search) {
    const q = `%${search.toLowerCase()}%`;
    query += ` AND (LOWER(c.displayName) LIKE ? OR LOWER(c.maskedEmail) LIKE ?)`;
    params.push(q, q);
  }

  const countRow = db.prepare(`SELECT COUNT(*) as count FROM (${query})`).get(...params);
  const totalItems = countRow.count;

  const p = parseInt(page);
  const s = parseInt(size);

  const allowedSortCols = { 'lastActivityAt': 's.lastActivityAt', 'createdAt': 'c.createdAt' };
  const orderCol = allowedSortCols[sort] || 's.lastActivityAt';
  
  query += ` ORDER BY ${orderCol} DESC LIMIT ? OFFSET ?`;
  params.push(s, p * s);

  const items = db.prepare(query).all(...params);
  const totalPages = Math.ceil(totalItems / s);

  res.json({
    items,
    page: p,
    size: s,
    totalItems,
    totalPages
  });
});

// ---------------------------------------------------------------------------
// Legacy Order API (kept for backwards compatibility with existing frontend)
// GET /api/orders/:orderId
// ---------------------------------------------------------------------------
app.get('/api/v1/legacy-orders/:orderId', async (req, res) => {
  const { orderId } = req.params;
  const sessionId = req.headers['x-session-id'];

  const order = db.prepare('SELECT orderId, customerId, sessionId, orderStatus, workflowStatus, workflowExecutionId, createdAt, updatedAt FROM orders WHERE orderId = ?').get(orderId);
  if (!order) return res.status(404).json({ error: 'Order not found.' });

  if (sessionId && order.sessionId !== sessionId) {
    return res.status(403).json({ error: 'Access denied. This order belongs to a different session.' });
  }

  const items = db.prepare('SELECT orderItemId as itemId, productId, sku, productNameSnapshot as name, imageSnapshot as imageUrl, quantity, (unitPriceMinorUnits / 100.0) as unitPrice, (lineTotalMinorUnits / 100.0) as lineTotal FROM order_items WHERE orderId = ?').all(orderId);
  order.items = items;

  // Sync live workflow status
  if (order.workflowExecutionId &&
      order.workflowStatus !== 'SUCCEEDED' &&
      order.workflowStatus !== 'FAILED' &&
      order.workflowStatus !== 'CANCELLED') {
    try {
      const configPath = require('path').join(__dirname, 'orchestrator-config.json');
      delete require.cache[require.resolve(configPath)];
      const config = require(configPath);

      const resp = await require('axios').get(
        `${ORCHESTRATOR_URL}/api/v1/workflow-executions/${order.workflowExecutionId}`,
        {
          headers: { 
            'X-Tenant-ID': config.tenantId || PLATFORM_TENANT_ID,
            'X-Correlation-ID': req.correlationId 
          },
          timeout: 2000,
        }
      );
      const liveStatus = resp.data.status;
      if (liveStatus && liveStatus !== order.workflowStatus) {
        order.workflowStatus = liveStatus;
        if (liveStatus === 'SUCCEEDED') order.orderStatus = 'DELIVERED';
        if (liveStatus === 'FAILED' || liveStatus === 'CANCELLED') order.orderStatus = 'FAILED';
        db.prepare('UPDATE orders SET workflowStatus = ?, orderStatus = ?, updatedAt = ? WHERE orderId = ?')
          .run(order.workflowStatus, order.orderStatus, new Date().toISOString(), orderId);
      }
    } catch (e) {
      console.warn(`[API] Failed to fetch live workflow status for order ${orderId}: ${e.message}`);
    }
  }

  res.json(order);
});

// ---------------------------------------------------------------------------
// Orchestrator Proxy — Workflow Graph
// ---------------------------------------------------------------------------
app.get('/api/v1/orchestrator/workflow-executions/:id/graph', async (req, res) => {
  const { id } = req.params;
  const sessionId = req.headers['x-session-id'];

  const matchingOrder = db.prepare(
    'SELECT orderId FROM orders WHERE workflowExecutionId = ? AND (? IS NULL OR sessionId = ?)'
  ).get(id, sessionId || null, sessionId || null);
  if (!matchingOrder) {
    return res.status(403).json({ error: 'Access denied. No order found for this session.' });
  }

  try {
    const axios = require('axios');
    const resp = await axios.get(
      `${ORCHESTRATOR_URL}/api/v1/workflow-executions/${id}/graph`,
      {
        headers: { 'X-Tenant-ID': PLATFORM_TENANT_ID },
        timeout: 8000,
      }
    );
    res.json(resp.data);
  } catch (e) {
    console.error(`[Proxy] Workflow graph fetch failed for ${id}:`, e.message);
    res.status(e.response ? e.response.status : 502).json({
      error: 'Failed to fetch workflow graph from orchestrator.',
      details: e.response ? e.response.data : e.message,
    });
  }
});

// ---------------------------------------------------------------------------
// Orchestrator Proxy — Workflow-Specific SSE Stream
// ---------------------------------------------------------------------------
app.get('/api/v1/orchestrator/workflow-executions/:id/events', (req, res) => {
  const { id } = req.params;
  const sessionId = req.headers['x-session-id'];

  const matchingOrder = db.prepare(
    'SELECT orderId FROM orders WHERE workflowExecutionId = ? AND (? IS NULL OR sessionId = ?)'
  ).get(id, sessionId || null, sessionId || null);
  if (!matchingOrder) {
    return res.status(403).json({ error: 'Access denied. No order found for this session.' });
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  const upstreamPath = `/api/v1/workflow-executions/${id}/events`;
  const urlObj = new URL(ORCHESTRATOR_URL);
  const isHttps = urlObj.protocol === 'https:';
  const transport = isHttps ? https : http;
  const upstreamPort = urlObj.port || (isHttps ? 443 : 80);

  const options = {
    hostname: urlObj.hostname,
    port: upstreamPort,
    path: upstreamPath,
    method: 'GET',
    headers: {
      'X-Tenant-ID': PLATFORM_TENANT_ID,
      'X-Correlation-ID': req.correlationId,
      'Accept': 'text/event-stream',
      'Cache-Control': 'no-cache',
    },
  };

  let clientClosed = false;

  const upstreamReq = transport.request(options, (upstreamRes) => {
    upstreamRes.on('data', chunk => {
      if (!res.writableEnded) res.write(chunk);
    });
    upstreamRes.on('end', () => {
      if (!res.writableEnded) res.end();
    });
    upstreamRes.on('error', err => {
      if (clientClosed) return;
      console.error(`[SSE Proxy] Upstream error for workflow ${id}:`, err.message);
      if (!res.writableEnded) {
        res.write(`event: error\ndata: ${JSON.stringify({ message: 'Upstream SSE disconnected' })}\n\n`);
        res.end();
      }
    });
  });

  addConnection(sessionId, res, upstreamReq);

  upstreamReq.on('error', err => {
    if (clientClosed) return;
    console.error(`[SSE Proxy] Cannot connect to orchestrator for workflow ${id}:`, err.message);
    if (!res.writableEnded) {
      res.write(`event: error\ndata: ${JSON.stringify({ message: 'Orchestrator SSE unavailable. Falling back to polling.' })}\n\n`);
      res.end();
    }
  });

  res.on('close', () => {
    clientClosed = true;
    console.log(`[SSE Proxy] Client disconnected for workflow ${id}.`);
    upstreamReq.destroy();
  });

  upstreamReq.end();
});

// ---------------------------------------------------------------------------
// Health Check
// ---------------------------------------------------------------------------
app.get('/api/v1/health', (req, res, next) => {
  try {
    const orderCount    = db.prepare('SELECT COUNT(*) as cnt FROM orders').get().cnt;
    const sessionCount  = db.prepare('SELECT COUNT(*) as cnt FROM customer_sessions WHERE sessionStatus = ?').get('ACTIVE').cnt;
    const eventCount    = db.prepare('SELECT COUNT(*) as cnt FROM customer_events').get().cnt;
    res.json({
      status: 'OK',
      orders: orderCount,
      activeSessions: sessionCount,
      totalEvents: eventCount,
      products: (require('./db').products || []).length,
    });
  } catch (e) {
    next(e);
  }
});

const { errorHandler } = require('./middleware/errorHandler');
app.use(errorHandler);


// ---------------------------------------------------------------------------
// Start Server
// ---------------------------------------------------------------------------
let sseClients = [];
const sse = require('./routes/sse')(sseClients);
app.use('/api/v1/stream', sse);

if (require.main === module) {
  validateStartupDependencies().then(() => {
    // Start retention task
    scheduleRetentionTask(db);
    // Start outbox relay
    scheduleOutboxRelay(db);

    // Start reconciliation
    const { scheduleReconciliation } = require('./jobs/reconciliationJob');
    scheduleReconciliation(db);

    const server = http.createServer(app);
    server.listen(PORT, () => {
      console.log(`\n🛒  ShopSphere Backend running on port ${PORT}`);
      console.log(`    Orchestrator: ${ORCHESTRATOR_URL}`);
      console.log(`    Health: /health/liveness, /health/readiness`);
      console.log(`    Routes: /api/v1/products, /api/v1/cart, /api/v1/checkout, /api/v1/sessions, /api/v1/orders, /api/v1/events`);
    });
  });
}

module.exports = { app, db };
