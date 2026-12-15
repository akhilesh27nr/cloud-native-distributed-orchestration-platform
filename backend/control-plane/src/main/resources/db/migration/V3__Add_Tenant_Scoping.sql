-- Add tenant_id to all scoped tables
ALTER TABLE namespaces ADD COLUMN tenant_id UUID;
ALTER TABLE task_definitions ADD COLUMN tenant_id UUID;
ALTER TABLE task_definition_versions ADD COLUMN tenant_id UUID;
ALTER TABLE workflow_definitions ADD COLUMN tenant_id UUID;
ALTER TABLE workflow_definition_versions ADD COLUMN tenant_id UUID;
ALTER TABLE task_schedules ADD COLUMN tenant_id UUID;
ALTER TABLE task_executions ADD COLUMN tenant_id UUID;
ALTER TABLE workflow_executions ADD COLUMN tenant_id UUID;
ALTER TABLE workflow_nodes ADD COLUMN tenant_id UUID;
ALTER TABLE workflow_node_executions ADD COLUMN tenant_id UUID;
ALTER TABLE execution_artifacts ADD COLUMN tenant_id UUID;
ALTER TABLE audit_events ADD COLUMN tenant_id UUID;
ALTER TABLE workers ADD COLUMN tenant_id UUID; -- optional scoping for dedicated workers

-- Assuming we can enforce NOT NULL later or after backfilling, but since this is pre-production we can just add them.
