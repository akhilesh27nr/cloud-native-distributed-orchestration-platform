CREATE TABLE IF NOT EXISTS api_keys (
    id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    hashed_key VARCHAR(255) NOT NULL,
    tenant_id VARCHAR(50) NOT NULL,
    namespace_id VARCHAR(50) NOT NULL,
    scopes VARCHAR(1000),
    created_by VARCHAR(255) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP WITH TIME ZONE,
    last_used_at TIMESTAMP WITH TIME ZONE,
    revoked BOOLEAN DEFAULT false
);

CREATE TABLE IF NOT EXISTS security_audit_events (
    id VARCHAR(50) PRIMARY KEY,
    actor_id VARCHAR(255) NOT NULL,
    actor_name VARCHAR(255),
    action VARCHAR(255) NOT NULL,
    resource_type VARCHAR(255) NOT NULL,
    resource_id VARCHAR(255),
    tenant_id VARCHAR(50),
    namespace_id VARCHAR(50),
    details TEXT,
    result VARCHAR(50) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_api_keys_tenant ON api_keys(tenant_id);
CREATE INDEX IF NOT EXISTS idx_security_audit_events_tenant ON security_audit_events(tenant_id);
CREATE INDEX IF NOT EXISTS idx_security_audit_events_actor ON security_audit_events(actor_id);
CREATE INDEX IF NOT EXISTS idx_security_audit_events_created_at ON security_audit_events(created_at);
