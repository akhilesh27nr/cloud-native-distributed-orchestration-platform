const request = require('supertest');
const express = require('express');
const Database = require('better-sqlite3');

jest.mock('jose', () => ({}));
jest.mock('jwks-rsa', () => () => ({ getSigningKey: jest.fn() }));

const ordersRouter = require('../routes/orders');
const { errorHandler } = require('../middleware/errorHandler');

let db;
let app;
const TENANT_ID = '11111111-1111-1111-1111-111111111111';

beforeAll(() => {
  db = new Database(':memory:');
  db.exec(`
    CREATE TABLE customers (customerId TEXT PRIMARY KEY, tenantId TEXT, displayName TEXT, maskedEmail TEXT, maskedPhone TEXT);
    CREATE TABLE customer_sessions (sessionId TEXT PRIMARY KEY, customerId TEXT, tenantId TEXT, lastActivityAt TEXT, sessionStatus TEXT, createdAt TEXT);
    CREATE TABLE orders (
      orderId TEXT PRIMARY KEY, orderNumber TEXT, tenantId TEXT, namespaceId TEXT, customerId TEXT, sessionId TEXT,
      workflowExecutionId TEXT, orderStatus TEXT, workflowStatus TEXT, totalAmountMinorUnits INTEGER DEFAULT 0,
      customerPhone TEXT, version INTEGER DEFAULT 1, createdAt TEXT, updatedAt TEXT, completedAt TEXT
    );
    CREATE TABLE order_items (
      orderItemId TEXT PRIMARY KEY, orderId TEXT, productId TEXT, sku TEXT, productNameSnapshot TEXT,
      imageSnapshot TEXT, quantity INTEGER, unitPriceMinorUnits INTEGER, lineTotalMinorUnits INTEGER
    );
    CREATE TABLE order_status_history (
      historyId TEXT PRIMARY KEY, orderId TEXT, tenantId TEXT, previousStatus TEXT, newStatus TEXT,
      reason TEXT, sourceApplication TEXT, operatorId TEXT, timestamp TEXT
    );
    CREATE TABLE customer_events (
      eventId TEXT PRIMARY KEY, eventType TEXT, tenantId TEXT, namespaceId TEXT, sourceApplication TEXT,
      sessionId TEXT, customerId TEXT, orderId TEXT, workflowExecutionId TEXT,
      businessReferenceType TEXT, businessReferenceId TEXT, severity TEXT, payload TEXT, timestamp TEXT, correlationId TEXT
    );
    CREATE TABLE outbox_events (
      id TEXT PRIMARY KEY, eventType TEXT, aggregateType TEXT, aggregateId TEXT, payload TEXT, status TEXT, createdAt TEXT
    );
    CREATE TABLE order_cancellations (
      cancellationId TEXT PRIMARY KEY, orderId TEXT, tenantId TEXT, reason TEXT, requestedBy TEXT,
      previousStatus TEXT, cancellationStatus TEXT, correlationId TEXT, timestamp TEXT
    );
    INSERT INTO orders (orderId, orderNumber, tenantId, customerId, sessionId, orderStatus, totalAmountMinorUnits, version, createdAt, updatedAt)
    VALUES ('ord-1', 'ORD-2026-TEST01', '${TENANT_ID}', 'cust-1', 'sess-1', 'PROCESSING', 49900, 1, '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z');
  `);

  app = express();
  app.use(express.json());
  app.use((req, res, next) => {
    req.user = { sub: 'cust-1', realm_access: { roles: ['PLATFORM_ADMIN'] } };
    next();
  });
  app.use('/api/v1/orders', ordersRouter(db));
  app.use(errorHandler);
});

afterAll(() => {
  if (db) db.close();
});

describe('Orders Integration API', () => {
  it('GET /api/v1/orders should list tenant orders', async () => {
    const res = await request(app)
      .get('/api/v1/orders')
      .set('X-Tenant-ID', TENANT_ID);

    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body.items)).toBe(true);
    expect(res.body.items.length).toBe(1);
    expect(res.body.items[0].orderNumber).toBe('ORD-2026-TEST01');
  });

  it('GET /api/v1/orders/:orderId should return 404 for nonexistent order', async () => {
    const res = await request(app)
      .get('/api/v1/orders/missing-id')
      .set('X-Tenant-ID', TENANT_ID);

    expect(res.statusCode).toBe(404);
  });

  it('POST /api/v1/orders/:orderId/cancel should cancel PROCESSING order', async () => {
    const res = await request(app)
      .post('/api/v1/orders/ord-1/cancel')
      .set('X-Tenant-ID', TENANT_ID)
      .send({ reason: 'Customer changed mind', version: 1 });

    expect(res.statusCode).toBe(200);
    expect(res.body.newStatus).toBe('CANCELLED');
  });
});
