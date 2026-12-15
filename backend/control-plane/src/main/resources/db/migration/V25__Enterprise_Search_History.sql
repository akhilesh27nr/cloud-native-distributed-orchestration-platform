-- V25__Enterprise_Search_History.sql

CREATE TABLE IF NOT EXISTS operator_search_history (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL,
    namespace_id UUID,
    operator_id VARCHAR(255) NOT NULL,
    search_query TEXT NOT NULL,
    resource_type VARCHAR(100),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_search_history_operator ON operator_search_history(tenant_id, operator_id, created_at DESC);

CREATE TABLE IF NOT EXISTS operator_bookmarks (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL,
    namespace_id UUID,
    operator_id VARCHAR(255) NOT NULL,
    resource_type VARCHAR(100) NOT NULL,
    resource_id VARCHAR(255) NOT NULL,
    title VARCHAR(255) NOT NULL,
    category VARCHAR(100),
    notes TEXT,
    route VARCHAR(512),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    last_updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    UNIQUE(tenant_id, operator_id, resource_type, resource_id)
);

CREATE INDEX IF NOT EXISTS idx_bookmarks_operator ON operator_bookmarks(tenant_id, operator_id);

-- Add Global Search Performance Indexes for Postgres
CREATE INDEX IF NOT EXISTS idx_workflow_exec_search ON workflow_executions(tenant_id, LOWER(CAST(id AS TEXT)));
CREATE INDEX IF NOT EXISTS idx_workflow_exec_busref_search ON workflow_executions(tenant_id, LOWER(business_reference_id));

CREATE INDEX IF NOT EXISTS idx_task_exec_search ON task_executions(tenant_id, LOWER(CAST(id AS TEXT)));
CREATE INDEX IF NOT EXISTS idx_task_exec_busref_search ON task_executions(tenant_id, LOWER(business_reference_id));

CREATE INDEX IF NOT EXISTS idx_audit_events_search ON audit_events(LOWER(action), LOWER(entity_type));
CREATE INDEX IF NOT EXISTS idx_platform_alerts_search ON platform_alerts(tenant_id, LOWER(title));
