-- Add Status to Workflow Definition Versions
ALTER TABLE workflow_definition_versions ADD COLUMN IF NOT EXISTS status VARCHAR(20) DEFAULT 'DRAFT' NOT NULL;
-- Migrate existing published flag to status
UPDATE workflow_definition_versions SET status = 'ACTIVE' WHERE published = true;
UPDATE workflow_definition_versions SET status = 'DRAFT' WHERE published = false;

-- We can drop published, but to prevent breaking other existing code that might query it without rebuilding, we'll keep it for now.

-- Add timeout configuration to workflow definitions
ALTER TABLE workflow_definition_versions ADD COLUMN IF NOT EXISTS workflow_timeout_seconds INT DEFAULT 86400 NOT NULL;
