-- 1. Create order_status_history table
CREATE TABLE IF NOT EXISTS order_status_history (
  historyId           TEXT PRIMARY KEY,
  orderId             TEXT NOT NULL,
  tenantId            TEXT NOT NULL,
  previousStatus      TEXT,
  newStatus           TEXT NOT NULL,
  paymentStatus       TEXT,
  fulfilmentStatus    TEXT,
  deliveryStatus      TEXT,
  reason              TEXT,
  sourceApplication   TEXT,
  operatorId          TEXT,
  workflowExecutionId TEXT,
  correlationId       TEXT,
  timestamp           TEXT NOT NULL,
  FOREIGN KEY(orderId) REFERENCES orders(orderId) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_order_status_history_orderId ON order_status_history(orderId);
