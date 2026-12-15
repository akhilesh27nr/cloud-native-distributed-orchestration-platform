PRAGMA foreign_keys=off;

-- Repair Carts Columns
ALTER TABLE carts ADD COLUMN namespaceId TEXT;
ALTER TABLE carts ADD COLUMN status TEXT DEFAULT 'ACTIVE';
ALTER TABLE carts ADD COLUMN version INTEGER DEFAULT 1;

ALTER TABLE carts ADD COLUMN subtotal REAL NOT NULL DEFAULT 0;
ALTER TABLE carts ADD COLUMN discount REAL NOT NULL DEFAULT 0;
ALTER TABLE carts ADD COLUMN tax REAL NOT NULL DEFAULT 0;
ALTER TABLE carts ADD COLUMN deliveryFee REAL NOT NULL DEFAULT 0;
ALTER TABLE carts ADD COLUMN total REAL NOT NULL DEFAULT 0;

UPDATE carts SET 
  subtotal = CAST(subtotalMinorUnits AS REAL) / 100.0,
  discount = CAST(discountMinorUnits AS REAL) / 100.0,
  tax = CAST(taxMinorUnits AS REAL) / 100.0,
  deliveryFee = CAST(deliveryFeeMinorUnits AS REAL) / 100.0,
  total = CAST(totalMinorUnits AS REAL) / 100.0;

ALTER TABLE carts DROP COLUMN subtotalMinorUnits;
ALTER TABLE carts DROP COLUMN discountMinorUnits;
ALTER TABLE carts DROP COLUMN taxMinorUnits;
ALTER TABLE carts DROP COLUMN deliveryFeeMinorUnits;
ALTER TABLE carts DROP COLUMN totalMinorUnits;

-- Repair Cart Items Columns and Foreign Key
CREATE TABLE IF NOT EXISTS cart_items_new (
  cartItemId            TEXT PRIMARY KEY,
  cartId                TEXT NOT NULL,
  sessionId             TEXT NOT NULL,
  productId             TEXT NOT NULL,
  sku                   TEXT,
  productNameSnapshot   TEXT,
  productImageSnapshot  TEXT,
  brandSnapshot         TEXT,
  variantSnapshot       TEXT,
  quantity              INTEGER NOT NULL DEFAULT 1,
  unitPrice             REAL NOT NULL DEFAULT 0,
  discount              REAL NOT NULL DEFAULT 0,
  tax                   REAL NOT NULL DEFAULT 0,
  lineTotal             REAL NOT NULL DEFAULT 0,
  warehouseId           TEXT DEFAULT 'BLR-WH-01',
  stockStatus           TEXT DEFAULT 'IN_STOCK',
  addedAt               TEXT NOT NULL,
  updatedAt             TEXT NOT NULL,
  variantId             TEXT,
  lengthMillimeters     INTEGER DEFAULT 0,
  widthMillimeters      INTEGER DEFAULT 0,
  heightMillimeters     INTEGER DEFAULT 0,
  fragile               INTEGER DEFAULT 0,
  restricted            INTEGER DEFAULT 0,
  FOREIGN KEY(cartId) REFERENCES carts(cartId) ON DELETE CASCADE
);

INSERT INTO cart_items_new (
  cartItemId, cartId, sessionId, productId, sku, productNameSnapshot, 
  productImageSnapshot, brandSnapshot, variantSnapshot, quantity, 
  unitPrice, discount, tax, lineTotal, warehouseId, stockStatus, 
  addedAt, updatedAt, variantId, lengthMillimeters, widthMillimeters, 
  heightMillimeters, fragile, restricted
)
SELECT 
  cartItemId, cartId, sessionId, productId, sku, productNameSnapshot, 
  productImageSnapshot, brandSnapshot, variantSnapshot, quantity, 
  CAST(unitPriceMinorUnits AS REAL) / 100.0, 
  CAST(discountMinorUnits AS REAL) / 100.0, 
  CAST(taxMinorUnits AS REAL) / 100.0, 
  CAST(lineTotalMinorUnits AS REAL) / 100.0, 
  warehouseId, stockStatus, 
  addedAt, updatedAt, variantId, lengthMillimeters, widthMillimeters, 
  heightMillimeters, fragile, restricted
FROM cart_items;

DROP TABLE cart_items;
ALTER TABLE cart_items_new RENAME TO cart_items;

CREATE INDEX IF NOT EXISTS idx_carts_tenant_session ON carts(tenantId, sessionId);
CREATE INDEX IF NOT EXISTS idx_cart_items_session ON cart_items(sessionId);
CREATE INDEX IF NOT EXISTS idx_cart_items_cartId ON cart_items(cartId);

PRAGMA foreign_keys=on;
