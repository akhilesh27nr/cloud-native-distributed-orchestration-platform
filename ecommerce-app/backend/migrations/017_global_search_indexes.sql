-- 017_global_search_indexes.sql
-- Add indexes to improve federated search performance in Node.js/SQLite backend

-- Customers
CREATE INDEX IF NOT EXISTS idx_customers_tenant_display ON customers(tenantId, displayName);
CREATE INDEX IF NOT EXISTS idx_customers_tenant_email ON customers(tenantId, maskedEmail);

-- Orders
CREATE INDEX IF NOT EXISTS idx_orders_tenant_lowerid ON orders(tenantId, orderId);

-- Packages
CREATE INDEX IF NOT EXISTS idx_packages_tenant_lowerid ON packages(tenantId, packageId);
CREATE INDEX IF NOT EXISTS idx_packages_tenant_orderid ON packages(tenantId, orderId);

-- Deliveries
CREATE INDEX IF NOT EXISTS idx_deliveries_tenant_tracking ON deliveries(tenantId, trackingId);
