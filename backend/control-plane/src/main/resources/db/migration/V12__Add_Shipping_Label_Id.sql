-- Add shipping_label_id to workflow_executions
ALTER TABLE workflow_executions ADD COLUMN shipping_label_id VARCHAR(100);

-- Add shipping_label_id to task_executions
ALTER TABLE task_executions ADD COLUMN shipping_label_id VARCHAR(100);
