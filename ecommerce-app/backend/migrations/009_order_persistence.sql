-- 1. Idempotency Keys Refinements
-- Add namespaceId, failureDetails, expiresAt, and enforce a composite UNIQUE constraint
DROP TABLE IF EXISTS idempotency_keys;

CREATE TABLE idempotency_keys (
  idempotencyKey      TEXT NOT NULL,
  tenantId            TEXT NOT NULL DEFAULT '00000000-0000-0000-0000-000000000001',
  namespaceId         TEXT NOT NULL DEFAULT 'default',
  sessionId           TEXT NOT NULL,
  customerId          TEXT,
  orderId             TEXT NOT NULL,
  workflowExecutionId TEXT,
  payloadFingerprint  TEXT,
  responseBody        TEXT,
  failureDetails      TEXT,
  status              TEXT NOT NULL DEFAULT 'PENDING',
  createdAt           TEXT NOT NULL,
  expiresAt           TEXT,
  UNIQUE (idempotencyKey, tenantId, namespaceId)
);

-- 2. Order Items Snapshot Extensions
ALTER TABLE order_items ADD COLUMN weightGrams REAL DEFAULT 0;

-- 3. Orders Versioning
ALTER TABLE orders ADD COLUMN version INTEGER DEFAULT 1;
