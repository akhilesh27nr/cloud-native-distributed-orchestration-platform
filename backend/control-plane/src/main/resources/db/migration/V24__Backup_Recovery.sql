CREATE TABLE backup_records (
    id UUID PRIMARY KEY,
    backup_type VARCHAR(50) NOT NULL,
    status VARCHAR(50) NOT NULL,
    started_at TIMESTAMP WITH TIME ZONE NOT NULL,
    completed_at TIMESTAMP WITH TIME ZONE,
    duration_ms BIGINT,
    size_bytes BIGINT,
    retention_status VARCHAR(50),
    failure_reason TEXT
);
