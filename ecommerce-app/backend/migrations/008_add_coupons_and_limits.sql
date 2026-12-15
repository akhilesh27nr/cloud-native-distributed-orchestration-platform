-- 1. Idempotency Keys Redesign
-- SQLite does not support ADD COLUMN cleanly for all scenarios or DROP COLUMN reliably in old versions,
-- but we can DROP the whole table since we are wiping keys as approved.
DROP TABLE IF EXISTS idempotency_keys;

CREATE TABLE idempotency_keys (
  idempotencyKey      TEXT PRIMARY KEY,
  tenantId            TEXT NOT NULL DEFAULT '00000000-0000-0000-0000-000000000001',
  sessionId           TEXT NOT NULL,
  customerId          TEXT,
  orderId             TEXT NOT NULL,
  workflowExecutionId TEXT,
  payloadFingerprint  TEXT,
  responseBody        TEXT,
  status              TEXT NOT NULL DEFAULT 'COMPLETED',
  createdAt           TEXT NOT NULL
);

-- 2. Coupons
CREATE TABLE IF NOT EXISTS coupons (
  couponCode TEXT PRIMARY KEY,
  tenantId TEXT NOT NULL DEFAULT '00000000-0000-0000-0000-000000000001',
  discountType TEXT NOT NULL DEFAULT 'PERCENTAGE', -- 'FIXED' or 'PERCENTAGE'
  discountValue REAL NOT NULL,
  minCartValue REAL DEFAULT 0,
  maxDiscount REAL,
  startDate TEXT,
  endDate TEXT,
  usageLimit INTEGER,
  usageCount INTEGER DEFAULT 0,
  customerUsageLimit INTEGER,
  active INTEGER DEFAULT 1,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);

-- 3. Carts and Orders Coupon Tracking
ALTER TABLE carts ADD COLUMN appliedCouponCode TEXT;
ALTER TABLE orders ADD COLUMN appliedCouponCode TEXT;

-- 4. Quantity Limits
ALTER TABLE products ADD COLUMN minQuantity INTEGER DEFAULT 1;
ALTER TABLE products ADD COLUMN maxQuantity INTEGER;
ALTER TABLE product_variants ADD COLUMN minQuantity INTEGER;
ALTER TABLE product_variants ADD COLUMN maxQuantity INTEGER;
