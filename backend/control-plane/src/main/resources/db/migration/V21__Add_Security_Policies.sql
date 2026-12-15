CREATE TABLE IF NOT EXISTS security_policies (
    id VARCHAR(50) PRIMARY KEY,
    tenant_id VARCHAR(50) NOT NULL,
    role_name VARCHAR(100) NOT NULL,
    resource_pattern VARCHAR(255) NOT NULL,
    action VARCHAR(50) NOT NULL,
    effect VARCHAR(50) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_security_policies_tenant ON security_policies(tenant_id);
