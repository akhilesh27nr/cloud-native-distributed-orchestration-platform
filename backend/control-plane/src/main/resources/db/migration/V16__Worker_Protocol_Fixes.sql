ALTER TABLE execution_log_chunks ADD COLUMN workflow_execution_id UUID;
ALTER TABLE execution_log_chunks ADD COLUMN node_execution_id UUID;
ALTER TABLE execution_log_chunks ADD COLUMN worker_id UUID;
ALTER TABLE execution_log_chunks ADD COLUMN attempt_number INT DEFAULT 1;
ALTER TABLE execution_log_chunks ADD COLUMN log_level VARCHAR(50);
ALTER TABLE execution_log_chunks ADD COLUMN correlation_id VARCHAR(255);

CREATE INDEX idx_execution_log_chunks_worker ON execution_log_chunks(worker_id);
CREATE INDEX idx_execution_log_chunks_workflow ON execution_log_chunks(workflow_execution_id);
CREATE INDEX idx_execution_log_chunks_node ON execution_log_chunks(node_execution_id);
