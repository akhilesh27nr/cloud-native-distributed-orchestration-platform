-- Immutability for audit_events table
CREATE OR REPLACE FUNCTION prevent_audit_modification()
RETURNS TRIGGER AS $$
BEGIN
    -- We allow deletion ONLY if a specific session variable is set (used by the cleanup job)
    IF current_setting('platform.audit_cleanup_mode', true) = 'true' THEN
        RETURN OLD;
    END IF;
    
    RAISE EXCEPTION 'Audit records are immutable and cannot be modified or deleted manually.';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER audit_immutability_trigger
BEFORE UPDATE OR DELETE ON audit_events
FOR EACH ROW
EXECUTE FUNCTION prevent_audit_modification();

-- Approval & Governance Workflow (Feature 6)
CREATE TABLE change_requests (
    id UUID PRIMARY KEY,
    tenant_id UUID,
    namespace_id UUID,
    requester_subject VARCHAR(100) NOT NULL,
    reviewer_subject VARCHAR(100),
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(100) NOT NULL,
    entity_id UUID,
    payload TEXT,
    status VARCHAR(50) NOT NULL, -- PENDING, APPROVED, REJECTED, APPLIED, ROLLED_BACK
    reason TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_change_requests_tenant ON change_requests(tenant_id);
CREATE INDEX idx_change_requests_status ON change_requests(status);

-- Data Export Governance (Feature 7)
CREATE TABLE data_exports (
    id UUID PRIMARY KEY,
    tenant_id UUID,
    namespace_id UUID,
    requester_subject VARCHAR(100) NOT NULL,
    resource_type VARCHAR(100) NOT NULL,
    filters TEXT,
    date_range_start TIMESTAMP WITH TIME ZONE,
    date_range_end TIMESTAMP WITH TIME ZONE,
    status VARCHAR(50) NOT NULL, -- REQUESTED, APPROVED, PROCESSING, COMPLETED, FAILED, EXPIRED
    file_url VARCHAR(500),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_data_exports_tenant ON data_exports(tenant_id);
