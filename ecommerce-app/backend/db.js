const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const dbPath = path.join(__dirname, 'shopsphere.db');
const db = new Database(dbPath);

// Enable WAL mode for better concurrent reads
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// ---------------------------------------------------------------------------
// Observability: Slow Query Logger
// ---------------------------------------------------------------------------
const originalPrepare = db.prepare.bind(db);
const SLOW_QUERY_THRESHOLD_MS = 200;

db.prepare = function(sql) {
  const stmt = originalPrepare(sql);
  
  const originalRun = stmt.run.bind(stmt);
  stmt.run = function(...args) {
    const start = Date.now();
    const result = originalRun(...args);
    const duration = Date.now() - start;
    if (duration > SLOW_QUERY_THRESHOLD_MS) {
      console.warn(`[DB] SLOW QUERY (${duration}ms): ${sql.substring(0, 150)}...`);
    }
    return result;
  };

  const originalGet = stmt.get.bind(stmt);
  stmt.get = function(...args) {
    const start = Date.now();
    const result = originalGet(...args);
    const duration = Date.now() - start;
    if (duration > SLOW_QUERY_THRESHOLD_MS) {
      console.warn(`[DB] SLOW QUERY (${duration}ms): ${sql.substring(0, 150)}...`);
    }
    return result;
  };

  const originalAll = stmt.all.bind(stmt);
  stmt.all = function(...args) {
    const start = Date.now();
    const result = originalAll(...args);
    const duration = Date.now() - start;
    if (duration > SLOW_QUERY_THRESHOLD_MS) {
      console.warn(`[DB] SLOW QUERY (${duration}ms): ${sql.substring(0, 150)}...`);
    }
    return result;
  };

  return stmt;
};

// ---------------------------------------------------------------------------
// Migrations — Run .sql files from migrations/ folder
// ---------------------------------------------------------------------------
db.exec(`
  CREATE TABLE IF NOT EXISTS schema_migrations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    filename TEXT NOT NULL UNIQUE,
    applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
`);

const migrationsDir = path.join(__dirname, 'migrations');
if (fs.existsSync(migrationsDir)) {
  const files = fs.readdirSync(migrationsDir)
    .filter(f => f.endsWith('.sql'))
    .sort();

  for (const file of files) {
    const isApplied = db.prepare('SELECT 1 FROM schema_migrations WHERE filename = ?').get(file);
    if (!isApplied) {
      console.log(`[DB] Applying migration: ${file}`);
      const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
      
      try {
        db.transaction(() => {
          db.exec(sql);
          db.prepare('INSERT INTO schema_migrations (filename) VALUES (?)').run(file);
        })();
        console.log(`[DB] Successfully applied ${file}`);
      } catch (err) {
        console.error(`[DB] Failed to apply migration ${file}:`, err.message);
        process.exit(1);
      }
    }
  }
} else {
  console.warn(`[DB] No migrations directory found at ${migrationsDir}`);
}

function ensureColumn(table, column, definition) {
  const tableExists = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name = ?").get(table);
  if (!tableExists) return;
  const cols = db.prepare(`PRAGMA table_info(${table})`).all();
  if (!cols.some(c => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

ensureColumn('idempotency_keys', 'updatedAt', 'TEXT');
ensureColumn('reconciliation_reports', 'status', "TEXT DEFAULT 'COMPLETED'");
ensureColumn('security_alerts', 'tenantId', "TEXT DEFAULT '11111111-1111-1111-1111-111111111111'");
ensureColumn('customers', 'email', 'TEXT');
ensureColumn('customers', 'phone', 'TEXT');
ensureColumn('customers', 'passwordHash', 'TEXT');
ensureColumn('customers', 'updatedAt', 'TEXT');
ensureColumn('orders', 'customerName', 'TEXT');
ensureColumn('orders', 'shippingAddressJson', 'TEXT');
ensureColumn('orders', 'paymentMethod', 'TEXT');

db.exec(`
  CREATE TABLE IF NOT EXISTS customer_addresses (
    addressId    TEXT PRIMARY KEY,
    customerId   TEXT NOT NULL,
    fullName     TEXT NOT NULL,
    phone        TEXT NOT NULL,
    addressLine1 TEXT NOT NULL,
    addressLine2 TEXT,
    city         TEXT NOT NULL,
    state        TEXT NOT NULL,
    pinCode      TEXT NOT NULL,
    label        TEXT NOT NULL DEFAULT 'Home',
    isDefault    INTEGER NOT NULL DEFAULT 0,
    createdAt    TEXT NOT NULL,
    updatedAt    TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS customer_wishlist (
    wishlistId TEXT PRIMARY KEY,
    ownerKey   TEXT NOT NULL,
    productId  TEXT NOT NULL,
    createdAt  TEXT NOT NULL,
    UNIQUE(ownerKey, productId)
  );
`);

// ---------------------------------------------------------------------------
// Products — Seed database from products.json if table is empty
// ---------------------------------------------------------------------------
const productsDataPath = path.join(__dirname, 'products.json');
if (fs.existsSync(productsDataPath)) {
  const count = db.prepare('SELECT COUNT(*) as cnt FROM products').get().cnt;
  if (count === 0) {
    console.log('[DB] Seeding products table from products.json...');
    const rawProducts = require(productsDataPath);
    
    // Check if warehouses are populated
    let wh = db.prepare('SELECT warehouseId FROM warehouses LIMIT 1').get();
    if (!wh) {
      db.prepare("INSERT INTO warehouses (warehouseId, warehouseName, location) VALUES ('BLR-WH-01', 'Bangalore Central Warehouse', 'Bangalore, India')").run();
      wh = { warehouseId: 'BLR-WH-01' };
    }

    const insertStmt = db.prepare(`
      INSERT INTO products (
        productId, sku, brand, name, category, subcategory, shortDescription, fullDescription,
        price, originalPrice, discountPercentage, stockQuantity, imageUrl, images,
        featured, trending, newArrival, slug, badges, variants, colors, sizes,
        highlights, specifications, rating, reviewCount, deliveryEstimate, seller,
        lengthMillimeters, widthMillimeters, heightMillimeters, fragile, restricted
      ) VALUES (
        ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?
      )
    `);

    const insertVariant = db.prepare(`
      INSERT INTO product_variants (variantId, productId, variantName, sku, size, color, storage, price, weightGrams)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertStock = db.prepare(`
      INSERT INTO warehouse_stock (stockId, productId, variantId, warehouseId, availableQuantity, reservedQuantity, soldQuantity)
      VALUES (?, ?, ?, ?, ?, 0, 0)
    `);

    db.transaction(() => {
      let vIdCounter = 1;
      let sIdCounter = 1;
      for (const p of rawProducts) {
        const basePrice = p.price || 0;
        const originalPrice = p.originalPrice || basePrice;
        insertStmt.run(
          p.id,
          `SKU-${(p.id || 'UNKNOWN').toUpperCase()}`,
          p.brand || 'Generic',
          p.name,
          p.category || 'General',
          p.subcategory || '',
          p.shortDescription || p.fullDescription || '',
          p.fullDescription || '',
          basePrice,
          originalPrice,
          p.discountPercentage || 0,
          p.stock || 100,
          p.images && p.images[0] ? p.images[0] : '/placeholder.jpg',
          JSON.stringify(p.images || []),
          p.featured ? 1 : 0,
          p.trending ? 1 : 0,
          p.newArrival ? 1 : 0,
          p.slug,
          JSON.stringify(p.badges || []),
          JSON.stringify(p.variants || []),
          JSON.stringify(p.colors || []),
          JSON.stringify(p.sizes || []),
          JSON.stringify(p.highlights || []),
          JSON.stringify(p.specifications || {}),
          p.rating || 4.0,
          p.reviewCount || 0,
          p.deliveryEstimate || '3-5 Business Days',
          p.seller || 'ShopSphere Store',
          p.lengthMillimeters || 100,
          p.widthMillimeters || 100,
          p.heightMillimeters || 100,
          p.fragile ? 1 : 0,
          p.restricted ? 1 : 0
        );

        // Seed 1 default variant per product
        const variantId = `var_${vIdCounter++}`;
        const sku = `SKU-${(p.id || 'UNKNOWN').toUpperCase()}-V1`;
        insertVariant.run(
          variantId,
          p.id,
          p.name + ' (Standard)',
          sku,
          p.sizes?.[0] || 'Default Size',
          p.colors?.[0] || 'Default Color',
          'N/A',
          basePrice,
          500 // default weight
        );

        // Seed stock for this variant in the default warehouse
        insertStock.run(
          `stock_${sIdCounter++}`,
          p.id,
          variantId,
          wh.warehouseId,
          p.stock || 100
        );
      }
    })();
    console.log('[DB] Successfully seeded products.');
  }
} else {
  console.warn('[DB] products.json not found.');
}

module.exports = { db };
