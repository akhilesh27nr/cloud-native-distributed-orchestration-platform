PRAGMA foreign_keys=off;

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
  currency              TEXT DEFAULT 'INR',
  version               INTEGER DEFAULT 1,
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
  FOREIGN KEY(cartId) REFERENCES carts(cartId) ON DELETE CASCADE,
  UNIQUE(cartId, productId, variantId)
);

-- Note: we use INSERT OR IGNORE to automatically discard duplicate rows for the same cart/product/variant 
-- if they exist in the old table, keeping only the first one encountered.
INSERT OR IGNORE INTO cart_items_new (
  cartItemId, cartId, sessionId, productId, sku, productNameSnapshot, 
  productImageSnapshot, brandSnapshot, variantSnapshot, quantity, 
  unitPrice, discount, tax, lineTotal, warehouseId, stockStatus, 
  addedAt, updatedAt, variantId, lengthMillimeters, widthMillimeters, 
  heightMillimeters, fragile, restricted
)
SELECT 
  cartItemId, cartId, sessionId, productId, sku, productNameSnapshot, 
  productImageSnapshot, brandSnapshot, variantSnapshot, quantity, 
  unitPrice, discount, tax, lineTotal, warehouseId, stockStatus, 
  addedAt, updatedAt, variantId, lengthMillimeters, widthMillimeters, 
  heightMillimeters, fragile, restricted
FROM cart_items;

DROP TABLE cart_items;
ALTER TABLE cart_items_new RENAME TO cart_items;

CREATE INDEX IF NOT EXISTS idx_cart_items_session ON cart_items(sessionId);
CREATE INDEX IF NOT EXISTS idx_cart_items_cartId ON cart_items(cartId);

PRAGMA foreign_keys=on;
