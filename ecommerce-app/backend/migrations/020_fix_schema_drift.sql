-- 020_fix_schema_drift.sql
CREATE TABLE IF NOT EXISTS reconciliation_reports (
  reportId TEXT PRIMARY KEY,
  status TEXT DEFAULT 'COMPLETED',
  timestamp TEXT,
  tenantId TEXT,
  namespaceId TEXT,
  totalOrders INTEGER,
  orphanedOrders INTEGER,
  mismatchedStates INTEGER,
  duplicateEvents INTEGER,
  details TEXT
);
