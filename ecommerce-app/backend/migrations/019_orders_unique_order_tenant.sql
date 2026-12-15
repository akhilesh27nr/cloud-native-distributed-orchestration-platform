-- 019_orders_unique_order_tenant.sql
-- Create unique composite index on orders(orderId, tenantId) to satisfy SQLite composite foreign key constraints

CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_order_tenant ON orders(orderId, tenantId);
