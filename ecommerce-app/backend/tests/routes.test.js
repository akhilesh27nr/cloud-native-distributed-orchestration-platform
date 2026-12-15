const request = require('supertest');
const express = require('express');
const Database = require('better-sqlite3');
const productsRouter = require('../routes/products');
const { errorHandler } = require('../middleware/errorHandler');

let db;
let app;

beforeAll(() => {
  db = new Database(':memory:');
  db.exec(`
    CREATE TABLE products (
      productId TEXT PRIMARY KEY, sku TEXT, brand TEXT, name TEXT, category TEXT,
      subcategory TEXT, shortDescription TEXT, fullDescription TEXT, price REAL,
      originalPrice REAL, discountPercentage REAL, stockQuantity INTEGER, imageUrl TEXT,
      images TEXT, featured INTEGER, trending INTEGER, newArrival INTEGER, slug TEXT,
      badges TEXT, variants TEXT, colors TEXT, sizes TEXT, highlights TEXT,
      specifications TEXT, rating REAL, reviewCount INTEGER, deliveryEstimate TEXT,
      seller TEXT, minQuantity INTEGER DEFAULT 1, maxQuantity INTEGER,
      fragile INTEGER DEFAULT 0, restricted INTEGER DEFAULT 0,
      lengthMillimeters INTEGER DEFAULT 100, widthMillimeters INTEGER DEFAULT 100, heightMillimeters INTEGER DEFAULT 100
    );
    CREATE TABLE product_variants (
      variantId TEXT PRIMARY KEY, productId TEXT, variantName TEXT, sku TEXT,
      size TEXT, color TEXT, storage TEXT, price REAL, weightGrams INTEGER DEFAULT 500
    );
    CREATE TABLE warehouse_stock (
      stockId TEXT PRIMARY KEY, productId TEXT, variantId TEXT, warehouseId TEXT,
      availableQuantity INTEGER DEFAULT 0, reservedQuantity INTEGER DEFAULT 0, soldQuantity INTEGER DEFAULT 0
    );
    INSERT INTO products (productId, sku, brand, name, category, price, originalPrice, stockQuantity, images, featured, trending, newArrival, slug, badges, variants, colors, sizes, highlights, specifications)
    VALUES ('1', 'SKU-1', 'TestBrand', 'Test Headphones', 'Audio', 1999, 2499, 25, '["/img1.jpg"]', 1, 0, 1, 'test-headphones', '[]', '[]', '["Black"]', '["One Size"]', '["ANC"]', '{}');
    INSERT INTO product_variants (variantId, productId, variantName, sku, price, weightGrams)
    VALUES ('var-1', '1', 'Standard', 'SKU-1-V1', 1999, 300);
    INSERT INTO warehouse_stock (stockId, productId, variantId, warehouseId, availableQuantity)
    VALUES ('stk-1', '1', 'var-1', 'BLR-WH-01', 25);
  `);

  app = express();
  app.use(express.json());
  app.use('/api/v1/products', productsRouter(db));
  app.use(errorHandler);
});

afterAll(() => {
  if (db) db.close();
});

describe('Products API', () => {
  it('GET /api/v1/products should return products', async () => {
    const res = await request(app).get('/api/v1/products');
    expect(res.statusCode).toEqual(200);
    expect(res.body.items).toBeDefined();
    expect(Array.isArray(res.body.items)).toBeTruthy();
    expect(res.body.items.length).toBeGreaterThan(0);
  });

  it('GET /api/v1/products/:id should return a specific product', async () => {
    const res = await request(app).get('/api/v1/products/1');
    expect(res.statusCode).toEqual(200);
    expect(res.body.id).toBe('1');
    expect(res.body.name).toBe('Test Headphones');
  });

  it('GET /api/v1/products/:id should return 404 for unknown product', async () => {
    const res = await request(app).get('/api/v1/products/nonexistent');
    expect(res.statusCode).toEqual(404);
  });
});
