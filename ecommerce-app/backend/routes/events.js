/**
 * routes/events.js
 * Unified Commerce Operations Event routes.
 *
 * Endpoints:
 *   POST /api/v1/events/customer-activity   — receive CommerceOperationsEvent, persist + forward
 *   GET  /api/v1/events/stream              — SSE proxy to control-plane global stream
 *   GET  /api/v1/orders/:orderId/events     — order-specific event log
 */
const express = require('express');
const { ApiError } = require('../middleware/errorHandler');
const http = require('http');
const https = require('https');
const axios = require('axios');
const {
  deriveActionLabel,
  touchCustomerSession,
  publishToControlPlaneSse,
  PLATFORM_NAMESPACE_ID,
} = require('../utils/liveTelemetry');
const Joi = require('joi');
const { addConnection } = require('../utils/sseTracker');

const eventSchema = Joi.object({
  eventId: Joi.string().uuid().allow(null, '').optional(),
  eventType: Joi.string().required(),
  tenantId: Joi.string().uuid().allow(null, '').optional(),
  namespaceId: Joi.string().uuid().allow(null, '').optional(),
  sourceApplication: Joi.string().allow(null, '').optional(),
  sessionId: Joi.string().allow(null, '').optional(),
  customerId: Joi.string().allow(null, '').optional(),
  orderId: Joi.string().allow(null, '').optional(),
  workflowExecutionId: Joi.string().uuid().allow(null, '').optional(),
  businessReferenceType: Joi.string().allow(null, '').optional(),
  businessReferenceId: Joi.string().allow(null, '').optional(),
  packageId: Joi.string().allow(null, '').optional(),
  trackingId: Joi.string().allow(null, '').optional(),
  workflowNodeExecutionId: Joi.string().uuid().allow(null, '').optional(),
  taskExecutionId: Joi.string().uuid().allow(null, '').optional(),
  workerId: Joi.string().uuid().allow(null, '').optional(),
  status: Joi.string().allow(null, '').optional(),
  severity: Joi.string().valid('INFO', 'WARNING', 'CRITICAL').allow(null, '').optional(),
  metadata: Joi.object().allow(null).optional(),
  timestamp: Joi.string().isoDate().allow(null, '').optional(),
  correlationId: Joi.string().allow(null, '').optional(),
  idempotencyKey: Joi.string().allow(null, '').optional()
}).unknown(true);

const ORCHESTRATOR_URL = process.env.ORCHESTRATOR_URL || 'http://localhost:8081';
const PLATFORM_TENANT_ID = process.env.PLATFORM_TENANT_ID || '11111111-1111-1111-1111-111111111111';

function getOrchestratorConfig() {
  try {
    const path = require('path');
    const configPath = path.join(__dirname, '..', 'orchestrator-config.json');
    delete require.cache[require.resolve(configPath)];
    return require(configPath);
  } catch (e) {
    return {};
  }
}

const sessionValidator = require('../middleware/sessionValidator');

// ─── Bounded deduplication cache ──────────────────────────────────────────
const recentEventsCache = new Map();
const DEDUP_EXPIRATION_MS = parseInt(process.env.EVENT_DEDUP_MS) || 2000;

function isDuplicate(tenantId, eventId, idempotencyKey, db) {
  const key = `${tenantId}:${idempotencyKey || eventId}`;
  if (!key) return false;
  
  const lastSeen = recentEventsCache.get(key);
  if (lastSeen && Date.now() - lastSeen < DEDUP_EXPIRATION_MS) {
    return true;
  }
  
  if (db) {
      try {
          const row = db.prepare('SELECT id FROM processed_messages WHERE messageId = ? AND tenantId = ?').get(idempotencyKey || eventId, tenantId);
          if (row) return true;
      } catch(e) {}
  }
  
  recentEventsCache.set(key, Date.now());
  
  if (db) {
      try {
          const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(); // 1 day
          db.prepare('INSERT OR IGNORE INTO processed_messages (id, messageId, consumerName, tenantId, status, processedAt, expiresAt) VALUES (?, ?, ?, ?, ?, ?, ?)')
            .run(require('crypto').randomUUID(), idempotencyKey || eventId, 'shopsphere_event_api', tenantId, 'COMPLETED', new Date().toISOString(), expiresAt);
      } catch(e) {}
  }
  
  // Keep cache bounded
  if (recentEventsCache.size > 1000) {
    const cutoff = Date.now() - DEDUP_EXPIRATION_MS * 5;
    for (const [k, ts] of recentEventsCache.entries()) {
      if (ts < cutoff) recentEventsCache.delete(k);
    }
  }
  return false;
}

module.exports = (db) => {
  const router = express.Router();
  router.use(sessionValidator(db));

  // ─── POST /api/v1/events/customer-activity ────────────────────────────────
  // Accepts a CommerceOperationsEvent, persists to DB, and optionally forwards
  // to control-plane track_analytics task (fire-and-forget).
  router.post('/customer-activity', async (req, res, next) => {
    const { error, value: event } = eventSchema.validate(req.body);
    if (error) {
      return next(new ApiError(400, 'BAD_REQUEST', `Validation Error: ${error.details[0].message}`, 'VALIDATION_FAILED'));
    }

    const now = new Date().toISOString();
    const eventId = event.eventId || require('crypto').randomUUID();
    const tenantId = event.tenantId || PLATFORM_TENANT_ID;

    if (isDuplicate(tenantId, eventId, event.idempotencyKey, db)) {
      return res.status(202).json({ status: 'accepted', eventId, duplicate: true });
    }

    // Strip sensitive information from metadata
    let cleanMetadata = { ...event.metadata };
    const sensitiveKeys = ['password', 'token', 'cardNumber', 'cvv', 'creditCard', 'secret', 'addressLine1'];
    for (const key of Object.keys(cleanMetadata)) {
      if (sensitiveKeys.some(sk => key.toLowerCase().includes(sk.toLowerCase()))) {
        delete cleanMetadata[key];
      }
    }

    // Persist to local DB
    try {
      db.prepare(`
        INSERT OR IGNORE INTO customer_events (
          eventId, eventType, tenantId, namespaceId, sourceApplication,
          sessionId, customerId, orderId, workflowExecutionId,
          businessReferenceType, businessReferenceId,
          packageId, trackingId, workflowNodeExecutionId, taskExecutionId, workerId,
          status, severity, payload, timestamp, correlationId
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        eventId,
        event.eventType,
        event.tenantId || PLATFORM_TENANT_ID,
        event.namespaceId || PLATFORM_NAMESPACE_ID,
        event.sourceApplication || 'SHOPSPHERE',
        event.sessionId || null,
        event.customerId || null,
        event.orderId || null,
        event.workflowExecutionId || null,
        event.businessReferenceType || null,
        event.businessReferenceId || null,
        event.packageId || null,
        event.trackingId || null,
        event.workflowNodeExecutionId || null,
        event.taskExecutionId || null,
        event.workerId || null,
        event.status || null,
        event.severity || 'INFO',
        JSON.stringify(cleanMetadata),
        event.timestamp || now,
        req.correlationId || event.correlationId || null
      );

      if (event.sessionId) {
        touchCustomerSession(db, {
          sessionId: event.sessionId,
          tenantId: event.tenantId || PLATFORM_TENANT_ID,
          customerId: event.customerId || null,
          currentPage: cleanMetadata.currentUrl || null,
          currentAction: deriveActionLabel(event.eventType, cleanMetadata),
          req,
          bodyMeta: cleanMetadata,
        });
      }
    } catch (dbErr) {
      console.error('[Events] DB persistence error:', dbErr.message);
    }

    // Publish immediately to Control Plane SSE so Live Activity & Dashboard reflect storefront actions in <1s
    publishToControlPlaneSse({
      eventId,
      eventType: event.eventType,
      tenantId: event.tenantId || PLATFORM_TENANT_ID,
      namespaceId: event.namespaceId || PLATFORM_NAMESPACE_ID,
      sourceApplication: event.sourceApplication || 'SHOPSPHERE',
      sessionId: event.sessionId || null,
      customerId: event.customerId || null,
      orderId: event.orderId || null,
      workflowExecutionId: event.workflowExecutionId || null,
      businessReferenceType: event.businessReferenceType || null,
      businessReferenceId: event.businessReferenceId || null,
      status: event.status || 'RECORDED',
      severity: event.severity || 'INFO',
      timestamp: event.timestamp || now,
      correlationId: req.correlationId || event.correlationId || null,
      metadata: cleanMetadata,
    }, req.correlationId);

    // Forward to control-plane track_analytics (fire-and-forget, never block)
    const config = getOrchestratorConfig();
    if (config.trackingTaskId) {
      axios.post(
        `${ORCHESTRATOR_URL}/api/v1/tasks/${config.trackingTaskId}/executions`,
        { input: JSON.stringify({ ...event, eventId }) },
        {
          headers: { 'X-Tenant-ID': config.tenantId || PLATFORM_TENANT_ID, 'X-Correlation-ID': req.correlationId || (req.headers && req.headers['x-correlation-id']) },
          timeout: 2000
        }
      ).catch(e => console.warn('[Events] Failed to forward to orchestrator:', e.message));
    }

    res.status(202).json({ status: 'accepted', eventId });
  });

  // ─── GET /api/v1/events/recent ─────────────────────────────────────────────
  // Returns recent customer/commerce events across the tenant for live monitoring & logs.
  router.get('/recent', (req, res, next) => {
    const tenantId = req.tenantId || req.headers['x-tenant-id'] || PLATFORM_TENANT_ID;
    const limit = Math.min(Math.max(parseInt(req.query.size || req.query.limit || '100', 10) || 100, 1), 200);
    try {
      const rows = db.prepare(`
        SELECT e.*, c.displayName AS customerName, c.maskedEmail AS customerEmail, o.orderNumber
        FROM customer_events e
        LEFT JOIN customers c ON e.customerId = c.customerId AND e.tenantId = c.tenantId
        LEFT JOIN orders o ON e.orderId = o.orderId
        WHERE e.tenantId = ?
        ORDER BY e.timestamp DESC
        LIMIT ?
      `).all(tenantId, limit);

      const items = rows.map((row) => {
        let metadata = {};
        try {
          metadata = row.payload ? JSON.parse(row.payload) : {};
        } catch {}
        return {
          eventId: row.eventId,
          eventType: row.eventType,
          tenantId: row.tenantId,
          namespaceId: row.namespaceId,
          sourceApplication: row.sourceApplication || 'SHOPSPHERE',
          sessionId: row.sessionId,
          customerId: row.customerId,
          customerName: row.customerName || null,
          customerEmail: row.customerEmail || null,
          orderId: row.orderId,
          orderNumber: row.orderNumber || null,
          workflowExecutionId: row.workflowExecutionId,
          businessReferenceType: row.businessReferenceType,
          businessReferenceId: row.businessReferenceId,
          status: row.status,
          severity: row.severity || 'INFO',
          timestamp: row.timestamp,
          correlationId: row.correlationId,
          metadata,
          payload: metadata,
        };
      });

      res.json({ items, count: items.length });
    } catch (err) {
      next(err);
    }
  });

  // ─── GET /api/v1/events/stream ────────────────────────────────────────────
  // SSE proxy — streams all platform events from control-plane to clients.
  router.get('/stream', (req, res, next) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();

    const sessionId = req.headers['x-session-id'] || req.query.sessionId; // Dashboard might not send headers easily for SSE, check query string if needed

    const upstreamPath = '/api/v1/events/stream';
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
        console.error('[Events SSE] Upstream error:', err.message);
        if (!res.writableEnded) {
          res.write(`event: error\ndata: ${JSON.stringify({ message: 'Upstream disconnected' })}\n\n`);
          res.end();
        }
      });
    });

    if (sessionId) {
      addConnection(sessionId, res, upstreamReq);
    }

    upstreamReq.on('error', err => {
      if (clientClosed) return;
      console.error('[Events SSE] Cannot connect to orchestrator:', err.message);
      if (!res.writableEnded) {
        res.write(`event: error\ndata: ${JSON.stringify({ message: 'Orchestrator SSE unavailable' })}\n\n`);
        res.end();
      }
    });

    res.on('close', () => {
      clientClosed = true;
      upstreamReq.destroy();
    });

    upstreamReq.end();
  });

  // ─── GET /api/v1/orders/:orderId/events ───────────────────────────────────
  // Returns the event history for a specific order.
  router.get('/orders/:orderId/events', (req, res, next) => {
    const { orderId } = req.params;
    const sessionId = req.headers['x-session-id'];
    const tenantId = req.tenantId;

    // Verify order exists and (optionally) session ownership
    const order = db.prepare('SELECT sessionId FROM orders WHERE orderId = ? AND tenantId = ?').get(orderId, tenantId);
    if (!order) return next(new ApiError(404, 'NOT_FOUND', 'Order not found.', 'RESOURCE_NOT_FOUND'))
    if (sessionId && order.sessionId !== sessionId) {
      return next(new ApiError(403, 'FORBIDDEN', 'Access denied.', 'ACCESS_DENIED'))
    }

    const events = db.prepare(`
      SELECT * FROM customer_events
      WHERE (orderId = ? OR businessReferenceId = ?) AND tenantId = ?
      ORDER BY timestamp DESC
      LIMIT 200
    `).all(orderId, orderId, tenantId);

    res.json({ orderId, events, count: events.length });
  });

  // ─── GET /api/v1/events/customer/:customerId ────────────────────────────
  // Returns the event history for a specific customer.
  router.get('/customer/:customerId', (req, res, next) => {
    const { customerId } = req.params;
    const tenantId = req.tenantId || req.headers['x-tenant-id'];

    const events = db.prepare(`
      SELECT * FROM customer_events
      WHERE customerId = ? AND tenantId = ?
      ORDER BY timestamp DESC
      LIMIT 200
    `).all(customerId, tenantId);

    res.json({ customerId, events, count: events.length });
  });

  // ─── GET /api/v1/events/session/:sessionId ──────────────────────────────
  // Returns the event history for a specific session.
  router.get('/session/:sessionId', (req, res, next) => {
    const { sessionId } = req.params;
    const tenantId = req.tenantId || req.headers['x-tenant-id'];

    const events = db.prepare(`
      SELECT * FROM customer_events
      WHERE sessionId = ? AND tenantId = ?
      ORDER BY timestamp DESC
      LIMIT 200
    `).all(sessionId, tenantId);

    res.json({ sessionId, events, count: events.length });
  });

  // ─── GET /api/v1/events/trace/:correlationId ─────────────────────────────
  // Returns the event history for a specific correlation ID across the system.
  router.get('/trace/:correlationId', (req, res, next) => {
    const { correlationId } = req.params;
    const tenantId = req.tenantId || req.headers['x-tenant-id'];

    const events = db.prepare(`
      SELECT * FROM customer_events
      WHERE correlationId = ? AND tenantId = ?
      ORDER BY timestamp ASC
    `).all(correlationId, tenantId);

    const history = db.prepare(`
      SELECT * FROM order_status_history
      WHERE orderId IN (SELECT orderId FROM customer_events WHERE correlationId = ? AND tenantId = ?) 
      AND tenantId = ?
      ORDER BY timestamp ASC
    `).all(correlationId, tenantId, tenantId);

    res.json({ correlationId, events, history });
  });

  // ─── GET /api/v1/security-alerts ─────────────────────────────────────────
  router.get('/security-alerts', (req, res, next) => {
    const { page = 0, size = 50 } = req.query;
    const offset = parseInt(page) * parseInt(size);

    const alerts = db.prepare('SELECT * FROM security_alerts ORDER BY timestamp DESC LIMIT ? OFFSET ?').all(parseInt(size), offset);
    const totalItems = db.prepare('SELECT COUNT(*) as total FROM security_alerts').get().total;
    const totalPages = Math.ceil(totalItems / parseInt(size));
    const hasNext = parseInt(page) < totalPages - 1;

    res.json({
      items: alerts,
      page: parseInt(page),
      size: parseInt(size),
      totalItems,
      totalPages,
      hasNext,
      hasPrevious: parseInt(page) > 0
    });
  });

  return router;
};
