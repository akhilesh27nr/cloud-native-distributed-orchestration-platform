CREATE TABLE platform_alerts (
    id UUID PRIMARY KEY,
    tenant_id VARCHAR(50) NOT NULL,
    namespace_id UUID,
    severity VARCHAR(20) NOT NULL, -- CRITICAL, HIGH, MEDIUM, LOW
    source VARCHAR(100) NOT NULL, -- WORKER, QUEUE, RABBITMQ, DATABASE, REDIS, WORKFLOW, SECURITY
    title VARCHAR(255) NOT NULL,
    description TEXT,
    related_resource_id VARCHAR(255),
    suggested_action TEXT,
    status VARCHAR(20) NOT NULL, -- OPEN, ACKNOWLEDGED, RESOLVED
    assigned_to VARCHAR(100),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_platform_alerts_tenant_status ON platform_alerts(tenant_id, status);
CREATE INDEX idx_platform_alerts_created_at ON platform_alerts(created_at);
