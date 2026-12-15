const request = require('supertest');
const { db } = require('../db');
const axios = require('axios');
jest.mock('axios');
let app;

// Create a minimal express app to test the router
const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { errorHandler } = require('../middleware/errorHandler');

beforeAll(() => {
  db.pragma('foreign_keys = OFF');
  db.exec(`
    DELETE FROM package_items;
    DELETE FROM packages;
    DELETE FROM packing_checklists;
    DELETE FROM delivery_events;
    DELETE FROM deliveries;
    DELETE FROM security_alerts;
    DELETE FROM carts;
    DELETE FROM cart_items;
    DELETE FROM customer_sessions;
    DELETE FROM idempotency_keys;
    DELETE FROM order_items;
    DELETE FROM orders;
    DELETE FROM customer_events;
  `);
  db.pragma('foreign_keys = ON');

  db.exec(`
    INSERT INTO customer_sessions (sessionId, tenantId, lastActivityAt, sessionStatus, createdAt) VALUES ('session-chk', '00000000-0000-0000-0000-000000000001', '${new Date().toISOString()}', 'ACTIVE', '${new Date().toISOString()}');
  `);

  app = express();
  app.use(express.json());
  
  // Mock orchestrator config and axios
  const checkoutRouter = require('../routes/checkout')(db);
  app.use('/api/checkout', checkoutRouter);
  app.use(errorHandler);
});

describe('Checkout and Order Persistence Tests', () => {
  beforeEach(() => {
    db.pragma('foreign_keys = OFF');
    db.exec(`
      DELETE FROM package_items;
      DELETE FROM packages;
      DELETE FROM packing_checklists;
      DELETE FROM delivery_events;
      DELETE FROM deliveries;
      DELETE FROM security_alerts;
      DELETE FROM carts;
      DELETE FROM cart_items;
      DELETE FROM idempotency_keys;
      DELETE FROM order_items;
      DELETE FROM orders;
      DELETE FROM customer_events;
    `);
    db.pragma('foreign_keys = ON');
  });

  const config = require('../orchestrator-config.json');
  const namespaceId = config.namespaceId || 'default';
  
  test('Should handle concurrent duplicate requests safely', async () => {
    db.exec(`
      INSERT INTO carts (cartId, sessionId, tenantId, createdAt, updatedAt) VALUES ('cart1', 'session-chk', '00000000-0000-0000-0000-000000000001', '2026', '2026');
      INSERT INTO cart_items (cartItemId, cartId, sessionId, productId, variantId, warehouseId, quantity, addedAt, updatedAt)
      VALUES ('ci1', 'cart1', 'session-chk', 'prod_1', 'var_1', 'BLR-WH-01', 2, '2026', '2026')
    `);

    const idempotencyKey = uuidv4();
    const payload = {
      customerName: 'Test Customer',
      customerEmail: 'test@example.com',
      customerPhone: '9876543210',
      shippingAddress: { line1: '123 Main Street', city: 'Bangalore', state: 'KA', pin: '560001' },
      paymentMethod: 'Cash on Delivery',
    };

    db.prepare(`
      INSERT INTO idempotency_keys (idempotencyKey, tenantId, namespaceId, sessionId, orderId, status, createdAt)
      VALUES (?, '00000000-0000-0000-0000-000000000001', ?, 'session-chk', 'ORD-TEST', 'PENDING', '2026')
    `).run(idempotencyKey, namespaceId);

    const res = await request(app)
      .post(`/api/checkout/session-chk`)
      .set('Idempotency-Key', idempotencyKey)
      .set('X-Tenant-Id', '00000000-0000-0000-0000-000000000001')
      .set('X-Session-Id', 'session-chk')
      .send(payload);

    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/Concurrent request in progress/);
  });

  test('Should persist order, order_items, and idempotency key on workflow success', async () => {
    db.exec(`
      INSERT INTO carts (cartId, sessionId, tenantId, createdAt, updatedAt) VALUES ('cart1', 'session-chk', '00000000-0000-0000-0000-000000000001', '2026', '2026');
      INSERT INTO cart_items (cartItemId, cartId, sessionId, productId, variantId, warehouseId, quantity, addedAt, updatedAt)
      VALUES ('ci2', 'cart1', 'session-chk', 'prod_1', 'var_1', 'BLR-WH-01', 2, '2026', '2026')
    `);

    const idempotencyKey = uuidv4();
    axios.post.mockResolvedValueOnce({ data: { executionId: 'wf-123', status: 'RUNNING' } }); // Workflow start success
    axios.post.mockResolvedValueOnce({}); // Event track success

    const res = await request(app)
      .post(`/api/checkout/session-chk`)
      .set('Idempotency-Key', idempotencyKey)
      .set('X-Tenant-Id', '00000000-0000-0000-0000-000000000001')
      .set('X-Session-Id', 'session-chk')
      .send({
        customerName: 'Test Customer',
        customerEmail: 'test@example.com',
        customerPhone: '9876543210',
        shippingAddress: { line1: '123 Main Street', city: 'Bangalore', state: 'KA', pin: '560001' },
        paymentMethod: 'UPI',
        paymentDetails: { upiId: 'test@upi' },
      });

    if (res.status !== 200) console.log(res.body);
    expect(res.status).toBe(200);
    expect(res.body.orderId).toBeDefined();
    expect(res.body.orderNumber).toMatch(/^ORD-/);
    
    // Verify orders table
    const order = db.prepare('SELECT * FROM orders WHERE orderId = ?').get(res.body.orderId);
    expect(order.orderStatus).toBe('PROCESSING');
    expect(order.workflowExecutionId).toBe('wf-123');
    
    // Verify order items snapshot
    const item = db.prepare('SELECT * FROM order_items WHERE orderId = ?').get(res.body.orderId);
    expect(item.quantity).toBe(2);
    expect(item.weightGrams).toBe(500);
    expect(item.fragile).toBe(0);
    
    // Verify idempotency
    const idemp = db.prepare('SELECT * FROM idempotency_keys WHERE idempotencyKey = ?').get(idempotencyKey);
    expect(idemp.status).toBe('COMPLETED');
  });

  test('Should persist order and failure state on workflow failure', async () => {
    db.exec(`
      INSERT INTO carts (cartId, sessionId, tenantId, createdAt, updatedAt) VALUES ('cart1', 'session-chk', '00000000-0000-0000-0000-000000000001', '2026', '2026');
      INSERT INTO cart_items (cartItemId, cartId, sessionId, productId, variantId, warehouseId, quantity, addedAt, updatedAt)
      VALUES ('ci3', 'cart1', 'session-chk', 'prod_1', 'var_1', 'BLR-WH-01', 2, '2026', '2026')
    `);

    const idempotencyKey = uuidv4();
    axios.post.mockRejectedValueOnce({ response: { data: 'Orchestrator down' } });

    const res = await request(app)
      .post(`/api/checkout/session-chk`)
      .set('Idempotency-Key', idempotencyKey)
      .set('X-Tenant-Id', '00000000-0000-0000-0000-000000000001')
      .set('X-Session-Id', 'session-chk')
      .send({
        customerName: 'Test Customer Two',
        customerEmail: 'test2@example.com',
        customerPhone: '9876543211',
        shippingAddress: { line1: '456 Market Road', city: 'Pune', state: 'MH', pin: '411001' },
        paymentMethod: 'Cash on Delivery',
      });

    expect(res.status).toBe(502);
    expect(res.body.message).toMatch(/Orchestrator is unavailable/);

    // Verify orders table still has the order but marked FAILED
    const order = db.prepare('SELECT * FROM orders WHERE customerEmail = ?').get('test2@example.com');
    expect(order.orderStatus).toBe('FAILED');
    expect(order.failureReason).toMatch(/Orchestrator down/);

    // Verify idempotency
    const idemp = db.prepare('SELECT * FROM idempotency_keys WHERE idempotencyKey = ?').get(idempotencyKey);
    expect(idemp.status).toBe('FAILED');
    expect(idemp.failureDetails).toMatch(/Orchestrator down/);
  });

  test('Should reject checkout with missing required customer/address details', async () => {
    db.exec(`
      INSERT INTO carts (cartId, sessionId, tenantId, createdAt, updatedAt) VALUES ('cart1', 'session-chk', '00000000-0000-0000-0000-000000000001', '2026', '2026');
      INSERT INTO cart_items (cartItemId, cartId, sessionId, productId, variantId, warehouseId, quantity, addedAt, updatedAt)
      VALUES ('ci4', 'cart1', 'session-chk', 'prod_1', 'var_1', 'BLR-WH-01', 1, '2026', '2026')
    `);

    const res = await request(app)
      .post('/api/checkout/session-chk')
      .set('Idempotency-Key', uuidv4())
      .set('X-Tenant-Id', '00000000-0000-0000-0000-000000000001')
      .set('X-Session-Id', 'session-chk')
      .send({ customerEmail: 'only-email@example.com' });

    expect(res.status).toBe(400);
    expect(res.body.errorCode || res.body.code).toBe('VALIDATION_FAILED');
  });
});
