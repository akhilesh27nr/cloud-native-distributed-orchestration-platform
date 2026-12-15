const request = require('supertest');
const express = require('express');
const Database = require('better-sqlite3');
jest.mock('axios', () => ({ post: jest.fn(() => Promise.resolve({})) }));

const authRouter = require('../routes/auth');
const wishlistRouter = require('../routes/wishlist');
const { errorHandler } = require('../middleware/errorHandler');

let db;
let app;

beforeAll(() => {
  db = new Database(':memory:');
  db.exec(`
    CREATE TABLE customers (
      customerId TEXT PRIMARY KEY,
      tenantId TEXT NOT NULL DEFAULT '11111111-1111-1111-1111-111111111111',
      externalAccountId TEXT,
      displayName TEXT,
      email TEXT,
      phone TEXT,
      maskedEmail TEXT,
      maskedPhone TEXT,
      passwordHash TEXT,
      accountType TEXT NOT NULL DEFAULT 'GUEST',
      createdAt TEXT NOT NULL,
      updatedAt TEXT,
      lastLoginAt TEXT,
      status TEXT NOT NULL DEFAULT 'ACTIVE'
    );
    CREATE TABLE customer_sessions (
      sessionId TEXT PRIMARY KEY,
      customerId TEXT,
      guestIdentifier TEXT,
      tenantId TEXT NOT NULL DEFAULT '11111111-1111-1111-1111-111111111111',
      loginTime TEXT,
      lastActivityAt TEXT NOT NULL,
      currentPage TEXT,
      authenticationMethod TEXT,
      sessionStatus TEXT NOT NULL DEFAULT 'ACTIVE',
      riskStatus TEXT NOT NULL DEFAULT 'LOW',
      createdAt TEXT NOT NULL
    );
    CREATE TABLE customer_events (
      eventId TEXT PRIMARY KEY,
      eventType TEXT NOT NULL,
      tenantId TEXT NOT NULL,
      sourceApplication TEXT NOT NULL,
      sessionId TEXT,
      customerId TEXT,
      timestamp TEXT NOT NULL,
      payload TEXT
    );
    CREATE TABLE customer_addresses (
      addressId TEXT PRIMARY KEY,
      customerId TEXT NOT NULL,
      fullName TEXT NOT NULL,
      phone TEXT NOT NULL,
      addressLine1 TEXT NOT NULL,
      addressLine2 TEXT,
      city TEXT NOT NULL,
      state TEXT NOT NULL,
      pinCode TEXT NOT NULL,
      label TEXT NOT NULL DEFAULT 'Home',
      isDefault INTEGER NOT NULL DEFAULT 0,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );
    CREATE TABLE customer_wishlist (
      wishlistId TEXT PRIMARY KEY,
      ownerKey TEXT NOT NULL,
      productId TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      UNIQUE(ownerKey, productId)
    );
    CREATE TABLE products (
      productId TEXT PRIMARY KEY, sku TEXT, brand TEXT, name TEXT, category TEXT,
      subcategory TEXT, shortDescription TEXT, fullDescription TEXT, price REAL,
      originalPrice REAL, discountPercentage REAL, stockQuantity INTEGER, imageUrl TEXT,
      images TEXT, slug TEXT, rating REAL, reviewCount INTEGER, deliveryEstimate TEXT, seller TEXT
    );
    CREATE TABLE product_variants (
      variantId TEXT PRIMARY KEY, productId TEXT, variantName TEXT, sku TEXT,
      size TEXT, color TEXT, storage TEXT, price REAL, weightGrams INTEGER
    );
    CREATE TABLE warehouse_stock (
      stockId TEXT PRIMARY KEY, productId TEXT, variantId TEXT, warehouseId TEXT, availableQuantity INTEGER
    );
    INSERT INTO products (productId, sku, brand, name, category, price, originalPrice, discountPercentage, stockQuantity, imageUrl, images, slug)
    VALUES ('prod_1', 'SKU-1', 'Nike', 'Nike Headphones', 'Electronics', 1999, 2499, 20, 10, '/product-fallback.svg', '["/product-fallback.svg"]', 'nike-headphones');
  `);

  app = express();
  app.use(express.json());
  app.use('/api/v1/auth', authRouter(db));
  app.use('/api/v1/wishlist', wishlistRouter(db));
  app.use(errorHandler);
});

afterAll(() => {
  if (db) db.close();
});

describe('Customer Auth, Addresses & Wishlist APIs', () => {
  let token;

  it('registers a new customer account and rejects invalid signup', async () => {
    const badRes = await request(app)
      .post('/api/v1/auth/register')
      .send({ fullName: 'A', email: 'bad', phone: '123', password: '123' });
    expect(badRes.status).toBe(400);

    const res = await request(app)
      .post('/api/v1/auth/register')
      .set('x-session-id', 'sess-auth-1')
      .send({
        fullName: 'Priya Sharma',
        email: 'priya@example.com',
        phone: '9876543210',
        password: 'password123',
      });
    expect(res.status).toBe(201);
    expect(res.body.token).toBeTruthy();
    expect(res.body.customer.fullName).toBe('Priya Sharma');
    token = res.body.token;
  });

  it('logs in registered customer and rejects wrong password', async () => {
    const failRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'priya@example.com', password: 'wrongpassword' });
    expect(failRes.status).toBe(401);

    const okRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'priya@example.com', password: 'password123' });
    expect(okRes.status).toBe(200);
    expect(okRes.body.token).toBeTruthy();
  });

  it('updates profile and manages saved addresses', async () => {
    const patchRes = await request(app)
      .patch('/api/v1/auth/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({ fullName: 'Priya S', phone: '9988776655' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.customer.fullName).toBe('Priya S');

    const addrRes = await request(app)
      .post('/api/v1/auth/addresses')
      .set('Authorization', `Bearer ${token}`)
      .send({
        fullName: 'Priya S',
        phone: '9988776655',
        addressLine1: '42 MG Road',
        city: 'Bengaluru',
        state: 'Karnataka',
        pinCode: '560001',
        isDefault: true,
      });
    expect(addrRes.status).toBe(201);

    const listRes = await request(app)
      .get('/api/v1/auth/addresses')
      .set('Authorization', `Bearer ${token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.items.length).toBe(1);
  });

  it('adds, lists, and removes wishlist items', async () => {
    const addRes = await request(app)
      .post('/api/v1/wishlist')
      .set('Authorization', `Bearer ${token}`)
      .send({ productId: 'prod_1' });
    expect(addRes.status).toBe(201);

    const getRes = await request(app)
      .get('/api/v1/wishlist')
      .set('Authorization', `Bearer ${token}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.items.length).toBe(1);
    expect(getRes.body.items[0].id).toBe('prod_1');

    const delRes = await request(app)
      .delete('/api/v1/wishlist/prod_1')
      .set('Authorization', `Bearer ${token}`);
    expect(delRes.status).toBe(200);
  });
});
