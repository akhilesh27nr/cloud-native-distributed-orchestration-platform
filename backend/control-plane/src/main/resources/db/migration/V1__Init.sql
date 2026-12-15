-- V1__Init.sql
-- Create namespaces table
CREATE TABLE namespaces (
    id UUID PRIMARY KEY,
    key VARCHAR(100) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    enabled BOOLEAN DEFAULT TRUE NOT NULL,
    created_by VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    version BIGINT DEFAULT 0 NOT NULL
);

-- Create namespace memberships table
CREATE TABLE namespace_memberships (
    id UUID PRIMARY KEY,
    namespace_id UUID NOT NULL REFERENCES namespaces(id) ON DELETE CASCADE,
    identity_subject VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT uk_namespace_subject UNIQUE (namespace_id, identity_subject)
);

-- Create task definitions table (draft/current_version_id set to NULL initially)
CREATE TABLE task_definitions (
    id UUID PRIMARY KEY,
    namespace_id UUID NOT NULL REFERENCES namespaces(id) ON DELETE CASCADE,
    task_key VARCHAR(100) NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    current_version_id UUID,
    enabled BOOLEAN DEFAULT TRUE NOT NULL,
    archived BOOLEAN DEFAULT FALSE NOT NULL,
    owner_team VARCHAR(100),
    created_by VARCHAR(255),
    updated_by VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    version BIGINT DEFAULT 0 NOT NULL,
    CONSTRAINT uk_namespace_task_key UNIQUE (namespace_id, task_key)
);

-- Create task definition versions table
CREATE TABLE task_definition_versions (
    id UUID PRIMARY KEY,
    task_definition_id UUID NOT NULL REFERENCES task_definitions(id) ON DELETE CASCADE,
    version_number INT NOT NULL,
    execution_type VARCHAR(50) NOT NULL,
    handler_key VARCHAR(255),
    container_image VARCHAR(255),
    image_digest VARCHAR(255),
    command_template TEXT,
    input_schema TEXT,
    default_input TEXT,
    output_schema TEXT,
    timeout_seconds INT DEFAULT 3600 NOT NULL,
    max_retries INT DEFAULT 3 NOT NULL,
    retry_backoff_seconds INT DEFAULT 5 NOT NULL,
    max_retry_backoff_seconds INT DEFAULT 300 NOT NULL,
    retryable_failure_codes VARCHAR(255),
    concurrency_policy VARCHAR(50) DEFAULT 'ALLOW' NOT NULL,
    max_concurrent_runs INT DEFAULT 1 NOT NULL,
    required_capabilities TEXT,
    resource_profile_key VARCHAR(100),
    queue_key VARCHAR(100) NOT NULL,
    artifact_policy TEXT,
    sensitive_input_paths TEXT,
    published BOOLEAN DEFAULT FALSE NOT NULL,
    created_by VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT uk_task_definition_version UNIQUE (task_definition_id, version_number)
);

-- Link task_definitions to current_version_id
ALTER TABLE task_definitions 
    ADD CONSTRAINT fk_task_defs_current_ver 
    FOREIGN KEY (current_version_id) REFERENCES task_definition_versions(id) ON DELETE SET NULL;

-- Create task schedules table
CREATE TABLE task_schedules (
    id UUID PRIMARY KEY,
    namespace_id UUID NOT NULL REFERENCES namespaces(id) ON DELETE CASCADE,
    target_type VARCHAR(50) NOT NULL,
    target_definition_id UUID NOT NULL,
    cron_expression VARCHAR(100),
    time_zone VARCHAR(50) DEFAULT 'UTC' NOT NULL,
    input_payload TEXT,
    misfire_policy VARCHAR(50) NOT NULL,
    enabled BOOLEAN DEFAULT TRUE NOT NULL,
    last_fire_at TIMESTAMP WITH TIME ZONE,
    next_fire_at TIMESTAMP WITH TIME ZONE,
    created_by VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    version BIGINT DEFAULT 0 NOT NULL
);

-- Create workflow definitions table
CREATE TABLE workflow_definitions (
    id UUID PRIMARY KEY,
    namespace_id UUID NOT NULL REFERENCES namespaces(id) ON DELETE CASCADE,
    workflow_key VARCHAR(100) NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    current_version_id UUID,
    enabled BOOLEAN DEFAULT TRUE NOT NULL,
    archived BOOLEAN DEFAULT FALSE NOT NULL,
    owner_team VARCHAR(100),
    created_by VARCHAR(255),
    updated_by VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    version BIGINT DEFAULT 0 NOT NULL,
    CONSTRAINT uk_namespace_workflow_key UNIQUE (namespace_id, workflow_key)
);

-- Create workflow definition versions table
CREATE TABLE workflow_definition_versions (
    id UUID PRIMARY KEY,
    workflow_definition_id UUID NOT NULL REFERENCES workflow_definitions(id) ON DELETE CASCADE,
    version_number INT NOT NULL,
    input_schema TEXT,
    default_input TEXT,
    failure_strategy VARCHAR(50) DEFAULT 'FAIL_FAST' NOT NULL,
    max_parallel_nodes INT DEFAULT 10 NOT NULL,
    published BOOLEAN DEFAULT FALSE NOT NULL,
    created_by VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT uk_workflow_definition_version UNIQUE (workflow_definition_id, version_number)
);

-- Link workflow_definitions to current_version_id
ALTER TABLE workflow_definitions 
    ADD CONSTRAINT fk_workflow_defs_current_ver 
    FOREIGN KEY (current_version_id) REFERENCES workflow_definition_versions(id) ON DELETE SET NULL;

-- Create workflow nodes table
CREATE TABLE workflow_nodes (
    id UUID PRIMARY KEY,
    workflow_version_id UUID NOT NULL REFERENCES workflow_definition_versions(id) ON DELETE CASCADE,
    node_key VARCHAR(100) NOT NULL,
    display_name VARCHAR(255) NOT NULL,
    task_definition_id UUID NOT NULL REFERENCES task_definitions(id) ON DELETE CASCADE,
    task_version_id UUID REFERENCES task_definition_versions(id) ON DELETE SET NULL,
    dependency_rule VARCHAR(50) DEFAULT 'ALL_SUCCESS' NOT NULL,
    input_mapping TEXT,
    condition_expression TEXT,
    retry_policy_override TEXT,
    timeout_override INT,
    continue_on_failure BOOLEAN DEFAULT FALSE NOT NULL,
    position_x DOUBLE PRECISION,
    position_y DOUBLE PRECISION,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT uk_workflow_version_node_key UNIQUE (workflow_version_id, node_key)
);

-- Create workflow edges table
CREATE TABLE workflow_edges (
    id UUID PRIMARY KEY,
    workflow_version_id UUID NOT NULL REFERENCES workflow_definition_versions(id) ON DELETE CASCADE,
    source_node_id UUID NOT NULL REFERENCES workflow_nodes(id) ON DELETE CASCADE,
    target_node_id UUID NOT NULL REFERENCES workflow_nodes(id) ON DELETE CASCADE,
    outcome_condition VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT uk_workflow_version_edge UNIQUE (workflow_version_id, source_node_id, target_node_id)
);

-- Create workflow executions table
CREATE TABLE workflow_executions (
    id UUID PRIMARY KEY,
    namespace_id UUID NOT NULL REFERENCES namespaces(id) ON DELETE CASCADE,
    workflow_version_id UUID NOT NULL REFERENCES workflow_definition_versions(id) ON DELETE CASCADE,
    trigger_type VARCHAR(50) NOT NULL,
    requested_by VARCHAR(255),
    idempotency_key VARCHAR(255),
    status VARCHAR(50) NOT NULL,
    input_payload TEXT,
    started_at TIMESTAMP WITH TIME ZONE,
    finished_at TIMESTAMP WITH TIME ZONE,
    failure_code VARCHAR(100),
    failure_message TEXT,
    duration_ms BIGINT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    version BIGINT DEFAULT 0 NOT NULL
);

-- Create workflow node executions table
CREATE TABLE workflow_node_executions (
    id UUID PRIMARY KEY,
    workflow_execution_id UUID NOT NULL REFERENCES workflow_executions(id) ON DELETE CASCADE,
    workflow_node_id UUID NOT NULL REFERENCES workflow_nodes(id) ON DELETE CASCADE,
    status VARCHAR(50) NOT NULL,
    resolved_input TEXT,
    latest_task_execution_id UUID, -- Back-linked below if needed, or left as UUID
    attempt_count INT DEFAULT 0 NOT NULL,
    ready_at TIMESTAMP WITH TIME ZONE,
    started_at TIMESTAMP WITH TIME ZONE,
    finished_at TIMESTAMP WITH TIME ZONE,
    skip_reason VARCHAR(255),
    version BIGINT DEFAULT 0 NOT NULL,
    CONSTRAINT uk_workflow_node_run UNIQUE (workflow_execution_id, workflow_node_id)
);

-- Create task executions table
CREATE TABLE task_executions (
    id UUID PRIMARY KEY,
    namespace_id UUID NOT NULL REFERENCES namespaces(id) ON DELETE CASCADE,
    task_version_id UUID NOT NULL REFERENCES task_definition_versions(id) ON DELETE CASCADE,
    workflow_execution_id UUID REFERENCES workflow_executions(id) ON DELETE SET NULL,
    workflow_node_execution_id UUID REFERENCES workflow_node_executions(id) ON DELETE SET NULL,
    trigger_type VARCHAR(50) NOT NULL,
    requested_by VARCHAR(255),
    idempotency_key VARCHAR(255),
    root_execution_id UUID,
    parent_execution_id UUID,
    attempt_number INT DEFAULT 1 NOT NULL,
    status VARCHAR(50) NOT NULL,
    priority INT DEFAULT 0 NOT NULL,
    queue_key VARCHAR(100) NOT NULL,
    input_payload TEXT,
    worker_id UUID,
    lease_token_hash VARCHAR(255),
    lease_expires_at TIMESTAMP WITH TIME ZONE,
    last_heartbeat_at TIMESTAMP WITH TIME ZONE,
    queued_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    dispatched_at TIMESTAMP WITH TIME ZONE,
    started_at TIMESTAMP WITH TIME ZONE,
    finished_at TIMESTAMP WITH TIME ZONE,
    timeout_seconds INT NOT NULL,
    exit_code INT,
    failure_type VARCHAR(50),
    failure_code VARCHAR(100),
    failure_message TEXT,
    progress_percent INT DEFAULT 0 NOT NULL,
    result_summary TEXT,
    duration_ms BIGINT,
    cancel_requested_at TIMESTAMP WITH TIME ZONE,
    version BIGINT DEFAULT 0 NOT NULL
);

-- Foreign key linking workflow_node_executions(latest_task_execution_id) to task_executions(id)
ALTER TABLE workflow_node_executions
    ADD CONSTRAINT fk_node_run_latest_task
    FOREIGN KEY (latest_task_execution_id) REFERENCES task_executions(id) ON DELETE SET NULL;

-- Create execution state history table
CREATE TABLE execution_state_history (
    id UUID PRIMARY KEY,
    execution_type VARCHAR(50) NOT NULL,
    execution_id UUID NOT NULL,
    previous_status VARCHAR(50),
    new_status VARCHAR(50) NOT NULL,
    actor_type VARCHAR(50),
    actor_identifier VARCHAR(255),
    reason_code VARCHAR(100),
    details TEXT,
    correlation_id VARCHAR(255),
    event_timestamp TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- Create execution log chunks table
CREATE TABLE execution_log_chunks (
    id UUID PRIMARY KEY,
    task_execution_id UUID NOT NULL REFERENCES task_executions(id) ON DELETE CASCADE,
    sequence_number BIGINT NOT NULL,
    stream VARCHAR(50) NOT NULL,
    content TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    archive_object_key VARCHAR(255),
    CONSTRAINT uk_execution_log_seq UNIQUE (task_execution_id, sequence_number)
);

-- Create workers table
CREATE TABLE workers (
    id UUID PRIMARY KEY,
    worker_key VARCHAR(100) UNIQUE NOT NULL,
    instance_name VARCHAR(255) NOT NULL,
    host_name VARCHAR(255) NOT NULL,
    worker_version VARCHAR(50) NOT NULL,
    supported_task_types TEXT,
    capabilities TEXT,
    labels TEXT,
    max_concurrency INT DEFAULT 10 NOT NULL,
    active_execution_count INT DEFAULT 0 NOT NULL,
    status VARCHAR(50) NOT NULL,
    registered_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    last_heartbeat_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    shutdown_at TIMESTAMP WITH TIME ZONE,
    metadata TEXT,
    version BIGINT DEFAULT 0 NOT NULL
);

-- Create worker execution leases table
CREATE TABLE worker_execution_leases (
    task_execution_id UUID PRIMARY KEY REFERENCES task_executions(id) ON DELETE CASCADE,
    worker_id UUID NOT NULL REFERENCES workers(id) ON DELETE CASCADE,
    lease_token_hash VARCHAR(255) NOT NULL,
    acquired_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    renewed_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    version BIGINT DEFAULT 0 NOT NULL
);

-- Create execution artifacts table
CREATE TABLE execution_artifacts (
    id UUID PRIMARY KEY,
    task_execution_id UUID NOT NULL REFERENCES task_executions(id) ON DELETE CASCADE,
    object_key VARCHAR(512) NOT NULL,
    display_name VARCHAR(255) NOT NULL,
    content_type VARCHAR(100),
    size_bytes BIGINT NOT NULL,
    sha256_checksum VARCHAR(64) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE
);

-- Create outbox messages table
CREATE TABLE outbox_messages (
    id UUID PRIMARY KEY,
    aggregate_type VARCHAR(100) NOT NULL,
    aggregate_id UUID NOT NULL,
    event_type VARCHAR(100) NOT NULL,
    schema_version INT DEFAULT 1 NOT NULL,
    payload TEXT NOT NULL,
    headers TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    published BOOLEAN DEFAULT FALSE NOT NULL,
    published_at TIMESTAMP WITH TIME ZONE,
    attempt_count INT DEFAULT 0 NOT NULL,
    next_attempt_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    last_error TEXT,
    status VARCHAR(50) DEFAULT 'PENDING' NOT NULL
);

-- Create consumed messages table (idempotency checks)
CREATE TABLE consumed_messages (
    consumer_name VARCHAR(100) NOT NULL,
    message_id VARCHAR(100) NOT NULL,
    consumed_timestamp TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    status VARCHAR(50),
    PRIMARY KEY (consumer_name, message_id)
);

-- Create audit events table
CREATE TABLE audit_events (
    id UUID PRIMARY KEY,
    namespace_id UUID,
    actor_subject VARCHAR(255) NOT NULL,
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(100) NOT NULL,
    entity_id UUID,
    outcome VARCHAR(50) NOT NULL,
    details TEXT,
    correlation_id VARCHAR(255),
    ip_address VARCHAR(45),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- Add indexes for efficient scanning and queries
CREATE INDEX idx_outbox_pending ON outbox_messages (status, next_attempt_at) WHERE published = FALSE;
CREATE INDEX idx_task_exec_state ON task_executions (status);
CREATE INDEX idx_task_exec_lease ON task_executions (lease_expires_at) WHERE status IN ('CLAIMED', 'RUNNING');
CREATE INDEX idx_workflow_exec_state ON workflow_executions (status);
CREATE INDEX idx_workflow_node_run_state ON workflow_node_executions (status);
CREATE INDEX idx_state_history_ref ON execution_state_history (execution_type, execution_id);
CREATE INDEX idx_log_chunks_exec ON execution_log_chunks (task_execution_id, sequence_number);
CREATE INDEX idx_audit_events_ns ON audit_events (namespace_id);
