ALTER TABLE workflow_executions ADD COLUMN business_reference VARCHAR(255);
ALTER TABLE workflow_executions ADD COLUMN application_name VARCHAR(255);

ALTER TABLE task_executions ADD COLUMN business_reference VARCHAR(255);
ALTER TABLE task_executions ADD COLUMN application_name VARCHAR(255);
