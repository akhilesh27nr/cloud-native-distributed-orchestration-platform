-- Add workflowExecutionId to deliveries to support resuming WAIT_FOR_EVENT nodes
ALTER TABLE deliveries ADD COLUMN workflowExecutionId TEXT;
