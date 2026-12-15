-- Indexes for efficient tenant querying
CREATE INDEX idx_task_definitions_tenant ON task_definitions(tenant_id);
CREATE INDEX idx_task_definition_versions_tenant_def ON task_definition_versions(tenant_id, task_definition_id);
CREATE INDEX idx_workflow_definitions_tenant ON workflow_definitions(tenant_id);
CREATE INDEX idx_workflow_definition_versions_tenant_def ON workflow_definition_versions(tenant_id, workflow_definition_id);
CREATE INDEX idx_task_schedules_tenant ON task_schedules(tenant_id);
CREATE INDEX idx_task_executions_tenant_status ON task_executions(tenant_id, status);
CREATE INDEX idx_task_executions_tenant_queued ON task_executions(tenant_id, queued_at);
CREATE INDEX idx_workflow_executions_tenant_status ON workflow_executions(tenant_id, status);
CREATE INDEX idx_workflow_node_executions_tenant ON workflow_node_executions(tenant_id);
CREATE INDEX idx_execution_artifacts_tenant ON execution_artifacts(tenant_id);
CREATE INDEX idx_audit_events_tenant_created ON audit_events(tenant_id, created_at);
