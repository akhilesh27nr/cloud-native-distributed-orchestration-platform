-- Add missing lease tracking fields to workflow_node_executions
ALTER TABLE workflow_node_executions ADD COLUMN task_execution_id UUID;
ALTER TABLE workflow_node_executions ADD COLUMN lease_token_hash VARCHAR(255);
