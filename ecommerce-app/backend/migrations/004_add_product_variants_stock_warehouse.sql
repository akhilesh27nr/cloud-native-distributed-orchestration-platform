-- ─── 1. Warehouses ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS warehouses (
  warehouseId TEXT PRIMARY KEY,
  warehouseName TEXT NOT NULL,
  location TEXT
);

-- Insert default warehouse
INSERT OR IGNORE INTO warehouses (warehouseId, warehouseName, location)
VALUES ('BLR-WH-01', 'Bangalore Central Warehouse', 'Bangalore, India');

-- ─── 2. Product Variants ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS product_variants (
  variantId TEXT PRIMARY KEY,
  productId TEXT NOT NULL,
  variantName TEXT NOT NULL,
  sku TEXT UNIQUE NOT NULL,
  size TEXT,
  color TEXT,
  storage TEXT,
  price REAL NOT NULL,
  weightGrams INTEGER NOT NULL DEFAULT 500,
  FOREIGN KEY(productId) REFERENCES products(productId)
);

-- ─── 3. Warehouse Stock ───────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS warehouse_stock (
  stockId TEXT PRIMARY KEY,
  productId TEXT NOT NULL,
  variantId TEXT NOT NULL,
  warehouseId TEXT NOT NULL,
  availableQuantity INTEGER DEFAULT 0,
  reservedQuantity INTEGER DEFAULT 0,
  soldQuantity INTEGER DEFAULT 0,
  UNIQUE(productId, variantId, warehouseId),
  FOREIGN KEY(productId) REFERENCES products(productId),
  FOREIGN KEY(variantId) REFERENCES product_variants(variantId),
  FOREIGN KEY(warehouseId) REFERENCES warehouses(warehouseId)
);

-- ─── 4. Schema Changes (Products) ─────────────────────────────────────────
ALTER TABLE products ADD COLUMN weightGrams INTEGER NOT NULL DEFAULT 500;

-- ─── 5. Schema Changes (Cart & Order Items) ───────────────────────────────
ALTER TABLE cart_items ADD COLUMN variantId TEXT;
ALTER TABLE order_items ADD COLUMN variantId TEXT;
ALTER TABLE package_items ADD COLUMN productImageSnapshot TEXT;

-- ─── 6. Enforce weightGrams globally ──────────────────────────────────────
-- Carts and orders don't store weight, but we should ensure package uses weightGrams.
-- Note: 002_standardize_money_and_units.sql already did:
-- ALTER TABLE packages RENAME COLUMN weight TO weightGrams;
-- ALTER TABLE packages RENAME COLUMN expectedWeight TO expectedWeightGrams;
