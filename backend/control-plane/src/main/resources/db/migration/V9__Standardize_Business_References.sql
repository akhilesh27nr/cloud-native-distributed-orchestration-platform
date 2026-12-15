ALTER TABLE workflow_executions RENAME COLUMN application_name TO source_application;
ALTER TABLE workflow_executions RENAME COLUMN business_reference TO business_reference_id;
ALTER TABLE workflow_executions ADD COLUMN business_reference_type VARCHAR(100);
ALTER TABLE workflow_executions ADD COLUMN customer_id VARCHAR(100);
ALTER TABLE workflow_executions ADD COLUMN session_id VARCHAR(100);
ALTER TABLE workflow_executions ADD COLUMN order_id VARCHAR(100);
ALTER TABLE workflow_executions ADD COLUMN package_id VARCHAR(100);
ALTER TABLE workflow_executions ADD COLUMN tracking_id VARCHAR(100);

ALTER TABLE task_executions RENAME COLUMN application_name TO source_application;
ALTER TABLE task_executions RENAME COLUMN business_reference TO business_reference_id;
ALTER TABLE task_executions ADD COLUMN business_reference_type VARCHAR(100);
ALTER TABLE task_executions ADD COLUMN customer_id VARCHAR(100);
ALTER TABLE task_executions ADD COLUMN session_id VARCHAR(100);
ALTER TABLE task_executions ADD COLUMN order_id VARCHAR(100);
ALTER TABLE task_executions ADD COLUMN package_id VARCHAR(100);
ALTER TABLE task_executions ADD COLUMN tracking_id VARCHAR(100);
