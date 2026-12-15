CREATE TABLE tenants (
    id UUID PRIMARY KEY,
    key VARCHAR(255) NOT NULL UNIQUE,
    display_name VARCHAR(255) NOT NULL,
    status VARCHAR(50) NOT NULL,
    home_region VARCHAR(100),
    assigned_cell VARCHAR(100),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    version BIGINT NOT NULL DEFAULT 0
);

CREATE TABLE tenant_memberships (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    identity_subject VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, identity_subject)
);

CREATE TABLE tenant_quotas (
    tenant_id UUID PRIMARY KEY REFERENCES tenants(id) ON DELETE CASCADE,
    requests_per_second INT NOT NULL DEFAULT 10,
    submission_burst INT NOT NULL DEFAULT 20,
    submissions_per_minute INT NOT NULL DEFAULT 100,
    max_queued_executions INT NOT NULL DEFAULT 1000,
    max_running_executions INT NOT NULL DEFAULT 50,
    max_sse_connections INT NOT NULL DEFAULT 5,
    max_artifact_bytes BIGINT NOT NULL DEFAULT 104857600, -- 100MB
    max_log_bytes_per_execution BIGINT NOT NULL DEFAULT 10485760, -- 10MB
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    version BIGINT NOT NULL DEFAULT 0
);

CREATE TABLE tenant_usage (
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    usage_window VARCHAR(50) NOT NULL, -- e.g., '2026-07', 'TOTAL'
    submissions BIGINT NOT NULL DEFAULT 0,
    queued_high_watermark INT NOT NULL DEFAULT 0,
    running_high_watermark INT NOT NULL DEFAULT 0,
    artifact_bytes BIGINT NOT NULL DEFAULT 0,
    log_bytes BIGINT NOT NULL DEFAULT 0,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    PRIMARY KEY (tenant_id, usage_window)
);
