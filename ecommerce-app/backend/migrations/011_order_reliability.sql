-- 011_order_reliability.sql

CREATE TABLE IF NOT EXISTS order_cancellations (
  cancellationId TEXT PRIMARY KEY,
  orderId TEXT NOT NULL,
  tenantId TEXT NOT NULL,
  reason TEXT,
  requestedBy TEXT,
  previousStatus TEXT,
  cancellationStatus TEXT,
  correlationId TEXT,
  timestamp TEXT NOT NULL,
  FOREIGN KEY(orderId, tenantId) REFERENCES orders(orderId, tenantId)
);

CREATE TABLE IF NOT EXISTS order_failures (
  failureId TEXT PRIMARY KEY,
  orderId TEXT NOT NULL,
  tenantId TEXT NOT NULL,
  failureCode TEXT,
  failureCategory TEXT,
  message TEXT,
  failedNodeId TEXT,
  failedExecutionId TEXT,
  workerId TEXT,
  retryable INTEGER,
  correlationId TEXT,
  timestamp TEXT NOT NULL,
  FOREIGN KEY(orderId, tenantId) REFERENCES orders(orderId, tenantId)
);

CREATE TABLE IF NOT EXISTS payments (
  paymentId TEXT PRIMARY KEY,
  orderId TEXT NOT NULL,
  tenantId TEXT NOT NULL,
  idempotencyKey TEXT NOT NULL,
  amount REAL NOT NULL,
  currency TEXT NOT NULL,
  providerReference TEXT,
  status TEXT NOT NULL,
  responseMetadata TEXT,
  createdAt TEXT NOT NULL,
  UNIQUE(tenantId, idempotencyKey),
  FOREIGN KEY(orderId, tenantId) REFERENCES orders(orderId, tenantId)
);

CREATE TABLE IF NOT EXISTS inventory_reservations (
  reservationId TEXT PRIMARY KEY,
  orderId TEXT NOT NULL,
  tenantId TEXT NOT NULL,
  productId TEXT NOT NULL,
  variantId TEXT NOT NULL,
  warehouseId TEXT NOT NULL,
  quantity INTEGER NOT NULL,
  createdAt TEXT NOT NULL,
  UNIQUE(orderId, productId, variantId, warehouseId),
  FOREIGN KEY(orderId, tenantId) REFERENCES orders(orderId, tenantId)
);
