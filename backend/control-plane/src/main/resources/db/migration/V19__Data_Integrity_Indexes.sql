-- Indexes for data integrity and performance

-- Indexes for querying workflows by tenant and namespace
CREATE INDEX IF NOT EXISTS idx_workflow_executions_tenant_namespace ON workflow_executions(tenant_id, namespace_id);
-- Indexes for workflow status filtering
CREATE INDEX IF NOT EXISTS idx_workflow_executions_status ON workflow_executions(status);

-- Indexes for task executions
CREATE INDEX IF NOT EXISTS idx_task_executions_tenant_namespace ON task_executions(tenant_id, namespace_id);
CREATE INDEX IF NOT EXISTS idx_task_executions_status ON task_executions(status);

-- Indexes for outbox processing
CREATE INDEX IF NOT EXISTS idx_outbox_messages_status ON outbox_messages(status);
CREATE INDEX IF NOT EXISTS idx_outbox_messages_created_at ON outbox_messages(created_at);

-- Indexes for idempotency keys
CREATE INDEX IF NOT EXISTS idx_workflow_executions_idempotency_key ON workflow_executions(idempotency_key);
CREATE INDEX IF NOT EXISTS idx_task_executions_idempotency_key ON task_executions(idempotency_key);
