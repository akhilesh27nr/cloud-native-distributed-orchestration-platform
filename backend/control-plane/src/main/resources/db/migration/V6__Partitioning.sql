-- Partitioning ExecutionStateHistory by Month
ALTER TABLE execution_state_history RENAME TO execution_state_history_old;

CREATE TABLE execution_state_history (
    id UUID NOT NULL,
    execution_type VARCHAR(50) NOT NULL,
    execution_id UUID NOT NULL,
    previous_status VARCHAR(50),
    new_status VARCHAR(50) NOT NULL,
    actor_type VARCHAR(50),
    actor_identifier VARCHAR(255),
    reason_code VARCHAR(100),
    details TEXT,
    correlation_id VARCHAR(255),
    event_timestamp TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    PRIMARY KEY (id, event_timestamp)
) PARTITION BY RANGE (event_timestamp);

CREATE TABLE execution_state_history_default PARTITION OF execution_state_history DEFAULT;
CREATE TABLE execution_state_history_2026_07 PARTITION OF execution_state_history FOR VALUES FROM ('2026-07-01 00:00:00Z') TO ('2026-08-01 00:00:00Z');
CREATE TABLE execution_state_history_2026_08 PARTITION OF execution_state_history FOR VALUES FROM ('2026-08-01 00:00:00Z') TO ('2026-09-01 00:00:00Z');

INSERT INTO execution_state_history SELECT * FROM execution_state_history_old;
DROP TABLE execution_state_history_old;

-- Partitioning AuditEvents by Day
ALTER TABLE audit_events RENAME TO audit_events_old;

CREATE TABLE audit_events (
    id UUID NOT NULL,
    namespace_id UUID,
    actor_subject VARCHAR(255) NOT NULL,
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(100) NOT NULL,
    entity_id UUID,
    outcome VARCHAR(50) NOT NULL,
    details TEXT,
    correlation_id VARCHAR(255),
    ip_address VARCHAR(45),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    tenant_id UUID,
    PRIMARY KEY (id, created_at)
) PARTITION BY RANGE (created_at);

CREATE TABLE audit_events_default PARTITION OF audit_events DEFAULT;
CREATE TABLE audit_events_2026_07_14 PARTITION OF audit_events FOR VALUES FROM ('2026-07-14 00:00:00Z') TO ('2026-07-15 00:00:00Z');
CREATE TABLE audit_events_2026_07_15 PARTITION OF audit_events FOR VALUES FROM ('2026-07-15 00:00:00Z') TO ('2026-07-16 00:00:00Z');

INSERT INTO audit_events SELECT * FROM audit_events_old;
DROP TABLE audit_events_old;

-- Recreate indexes
CREATE INDEX idx_state_history_ref ON execution_state_history (execution_type, execution_id);
CREATE INDEX idx_audit_events_ns ON audit_events (namespace_id);
