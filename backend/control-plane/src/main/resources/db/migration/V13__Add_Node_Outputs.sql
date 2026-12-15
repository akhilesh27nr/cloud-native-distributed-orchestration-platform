-- Add node output and tracking fields to workflow_node_executions
ALTER TABLE workflow_node_executions ADD COLUMN output_payload TEXT;
ALTER TABLE workflow_node_executions ADD COLUMN worker_id VARCHAR(100);
ALTER TABLE workflow_node_executions ADD COLUMN completed_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE workflow_node_executions ADD COLUMN correlation_id VARCHAR(100);
