const express = require('express');
const request = require('supertest');
const Database = require('better-sqlite3');
const cartRoute = require('../routes/cart');

let db;
let app;
let mockTenantId = '00000000-0000-0000-0000-000000000001';

beforeAll(() => {
  db = new Database(':memory:');
  
  // Minimal schema needed for cart tests
  db.exec(`
    CREATE TABLE carts (cartId TEXT PRIMARY KEY, sessionId TEXT NOT NULL UNIQUE, tenantId TEXT, currency TEXT DEFAULT 'INR', subtotal REAL DEFAULT 0, discount REAL DEFAULT 0, tax REAL DEFAULT 0, deliveryFee REAL DEFAULT 0, total REAL DEFAULT 0, status TEXT, version INTEGER DEFAULT 1, appliedCouponCode TEXT, namespaceId TEXT, createdAt TEXT, updatedAt TEXT);
    CREATE TABLE cart_items (cartItemId TEXT PRIMARY KEY, cartId TEXT, sessionId TEXT, productId TEXT, variantId TEXT, sku TEXT, quantity INTEGER, unitPrice REAL, discount REAL, tax REAL, lineTotal REAL, warehouseId TEXT, stockStatus TEXT, productNameSnapshot TEXT, productImageSnapshot TEXT, brandSnapshot TEXT, variantSnapshot TEXT, addedAt TEXT, updatedAt TEXT, lengthMillimeters REAL, widthMillimeters REAL, heightMillimeters REAL, fragile INTEGER, restricted INTEGER, currency TEXT, version INTEGER);
    CREATE TABLE products (productId TEXT PRIMARY KEY, name TEXT, brand TEXT, sku TEXT, price REAL, originalPrice REAL, discountPercentage REAL, restricted INTEGER, minQuantity INTEGER, maxQuantity INTEGER, imageUrl TEXT);
    CREATE TABLE product_variants (variantId TEXT PRIMARY KEY, productId TEXT, sku TEXT, variantName TEXT, price REAL, minQuantity INTEGER, maxQuantity INTEGER);
    CREATE TABLE warehouse_stock (productId TEXT, variantId TEXT, warehouseId TEXT, availableQuantity INTEGER, reservedQuantity INTEGER);
    CREATE TABLE customer_sessions (sessionId TEXT PRIMARY KEY, customerId TEXT, tenantId TEXT, lastActivityAt TEXT, sessionStatus TEXT, createdAt TEXT);
    CREATE TABLE coupons (couponCode TEXT PRIMARY KEY, tenantId TEXT, discountType TEXT, discountValue REAL, minCartValue REAL, maxDiscount REAL, startDate TEXT, endDate TEXT, usageLimit INTEGER, usageCount INTEGER, active INTEGER);
  `);
  
  db.exec(`
    INSERT INTO products (productId, name, brand, sku, price, originalPrice, restricted) VALUES ('prod1', 'Test Product', 'Brand X', 'SKU-001', 100, 100, 0);
    INSERT INTO product_variants (variantId, productId, sku, variantName, price) VALUES ('var1', 'prod1', 'SKU-001-V1', 'Default', 100);
    INSERT INTO warehouse_stock (productId, variantId, warehouseId, availableQuantity, reservedQuantity) VALUES ('prod1', 'var1', 'wh1', 10, 0);
    
    INSERT INTO customer_sessions (sessionId, tenantId, lastActivityAt, sessionStatus, createdAt) VALUES ('session-123', '11111111-1111-1111-1111-111111111111', '2026-07-25', 'ACTIVE', '2026-07-25');

    INSERT INTO coupons (couponCode, tenantId, discountType, discountValue, minCartValue, active) VALUES ('SAVE10', '11111111-1111-1111-1111-111111111111', 'FIXED', 10, 50, 1);
  `);

  app = express();
  app.use(express.json());
  
  // Mock middleware
  app.use((req, res, next) => {
    req.tenantId = mockTenantId;
    next();
  });
  
  app.use('/api/cart', cartRoute(db));

  app.use((err, req, res, next) => {
    res.status(err.status || err.statusCode || 500).json({ error: err.code || 'INTERNAL_ERROR', message: err.message });
  });
});

afterAll(() => {
  db.close();
});

describe('Cart Backend Tests', () => {
  const sessionId = 'session-123';

  test('Should add item to cart (guest)', async () => {
    const res = await request(app)
      .post(`/api/cart/${sessionId}/items`)
      .send({
        productId: 'prod1',
        variantId: 'var1',
        warehouseId: 'wh1',
        quantity: 2,
        cartVersion: 1
      });

    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0].quantity).toBe(2);
    expect(res.body.version).toBe(2);
  });

  test('Should enforce product quantity limits', async () => {
    const res = await request(app)
      .post(`/api/cart/${sessionId}/items`)
      .send({
        productId: 'prod1',
        variantId: 'var1',
        warehouseId: 'wh1',
        quantity: 100, // exceeds available stock (10) and MAX_QUANTITY_PER_ITEM (50)
        cartVersion: 2
      });

    // We should get a 400 or 409 depending on which limit trips first
    expect([400, 409]).toContain(res.status);
  });

  test('Should apply coupon', async () => {
    const res = await request(app)
      .post(`/api/cart/${sessionId}/coupon`)
      .send({ code: 'SAVE10' });
      
    expect(res.status).toBe(200);
    expect(res.body.appliedCouponCode).toBe('SAVE10');
    expect(res.body.subtotal).toBe(200); // 2 * 100
    // Total should reflect tax + 50 delivery - 10 discount.
    // 200 subtotal - 10 discount = 190 taxable. 190 * 0.18 = 34.2 tax. 190+34.2+50 = 274.2
    expect(res.body.discount).toBe(10);
  });

  test('Should reject optimistic lock conflict', async () => {
    const res = await request(app)
      .patch(`/api/cart/${sessionId}/items/prod1`)
      .send({
        quantity: 3,
        cartVersion: 1 // Outdated version, current is 2+
      });
      
    expect(res.status).toBe(409);
    expect(res.body.error).toBe('VERSION_CONFLICT');
  });

  test('Should clear cart', async () => {
    const currentCart = await request(app).get(`/api/cart/${sessionId}`);
    const res = await request(app)
      .delete(`/api/cart/${sessionId}`)
      .send({ cartVersion: currentCart.body.version });
      
    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(0);
  });
});
