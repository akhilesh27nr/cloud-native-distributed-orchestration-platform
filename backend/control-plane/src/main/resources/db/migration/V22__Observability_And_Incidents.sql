-- Alter platform_alerts to act as the Incident Center
ALTER TABLE platform_alerts
ADD COLUMN IF NOT EXISTS escalation_level INT DEFAULT 0,
ADD COLUMN IF NOT EXISTS trace_id VARCHAR(255),
ADD COLUMN IF NOT EXISTS correlation_id VARCHAR(255),
ADD COLUMN IF NOT EXISTS error_details TEXT;

-- Incident Timeline Events
CREATE TABLE IF NOT EXISTS incident_timeline_events (
    id UUID PRIMARY KEY,
    incident_id UUID NOT NULL REFERENCES platform_alerts(id) ON DELETE CASCADE,
    event_type VARCHAR(50) NOT NULL,
    message TEXT NOT NULL,
    created_by VARCHAR(100),
    timestamp TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_incident_timeline_incident_id ON incident_timeline_events(incident_id);
CREATE INDEX IF NOT EXISTS idx_incident_timeline_timestamp ON incident_timeline_events(timestamp);

-- Alert Rules
CREATE TABLE IF NOT EXISTS alert_rules (
    id UUID PRIMARY KEY,
    tenant_id VARCHAR(50) NOT NULL,
    name VARCHAR(255) NOT NULL,
    metric_type VARCHAR(50) NOT NULL,
    threshold DOUBLE PRECISION NOT NULL,
    window_seconds INT NOT NULL,
    cooldown_minutes INT NOT NULL,
    severity VARCHAR(20) NOT NULL,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_alert_rules_tenant_id ON alert_rules(tenant_id);

-- Escalation Policies
CREATE TABLE IF NOT EXISTS escalation_policies (
    id UUID PRIMARY KEY,
    tenant_id VARCHAR(50) NOT NULL,
    level INT NOT NULL,
    timeout_minutes INT NOT NULL,
    target_type VARCHAR(50) NOT NULL, -- TEAM, OPERATOR
    target_value VARCHAR(100) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_escalation_policies_tenant_id ON escalation_policies(tenant_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_escalation_policies_tenant_level ON escalation_policies(tenant_id, level);
