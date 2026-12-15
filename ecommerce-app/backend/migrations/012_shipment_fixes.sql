-- 012_shipment_fixes.sql

CREATE TABLE IF NOT EXISTS shipment_operations (
  operationId TEXT PRIMARY KEY,
  tenantId TEXT NOT NULL,
  orderId TEXT NOT NULL,
  packageId TEXT NOT NULL,
  operationType TEXT NOT NULL, -- e.g. GENERATE_LABEL, DISPATCH
  providerReference TEXT,
  trackingId TEXT,
  labelId TEXT,
  status TEXT NOT NULL,
  timestamp TEXT NOT NULL,
  UNIQUE(tenantId, orderId, packageId, operationType),
  FOREIGN KEY(orderId, tenantId) REFERENCES orders(orderId, tenantId)
);
