-- Add version columns for Optimistic Locking
-- (orders already has version from 009_order_persistence.sql)
ALTER TABLE packages ADD COLUMN version INTEGER NOT NULL DEFAULT 0;
ALTER TABLE deliveries ADD COLUMN version INTEGER NOT NULL DEFAULT 0;

-- Database Indexing for High-Frequency queries
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(orderStatus);
CREATE INDEX IF NOT EXISTS idx_orders_session_id ON orders(sessionId);
CREATE INDEX IF NOT EXISTS idx_packages_order_id ON packages(orderId);
CREATE INDEX IF NOT EXISTS idx_packages_status ON packages(packageStatus);
CREATE INDEX IF NOT EXISTS idx_deliveries_tracking_id ON deliveries(trackingId);
CREATE INDEX IF NOT EXISTS idx_deliveries_order_id ON deliveries(orderId);
CREATE INDEX IF NOT EXISTS idx_deliveries_status ON deliveries(currentStatus);

-- Database Constraints
-- For SQLite, adding constraints to existing tables requires table recreation. 
-- Since we want to preserve data, we rely on the application to enforce certain check constraints 
-- or use triggers. We will add a UNIQUE constraint index for trackingId.
CREATE UNIQUE INDEX IF NOT EXISTS idx_deliveries_tracking_unique ON deliveries(trackingId) WHERE trackingId IS NOT NULL;
