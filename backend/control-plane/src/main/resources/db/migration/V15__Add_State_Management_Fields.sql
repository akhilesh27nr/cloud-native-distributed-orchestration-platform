-- Migration: V15__Add_State_Management_Fields.sql
-- Adds new fields to support Retry, Waiting, Cancellation, and Compensation.

-- 1. Workflow Node Execution additions
ALTER TABLE workflow_node_executions
    ADD COLUMN failure_code VARCHAR(100),
    ADD COLUMN failure_category VARCHAR(100),
    ADD COLUMN failure_message TEXT,
    ADD COLUMN retryable BOOLEAN,
    ADD COLUMN failed_at TIMESTAMP WITH TIME ZONE,
    ADD COLUMN waiting_reason VARCHAR(255),
    ADD COLUMN required_input_type VARCHAR(100),
    ADD COLUMN available_actions TEXT,
    ADD COLUMN timeout_rules TEXT,
    ADD COLUMN next_retry_at TIMESTAMP WITH TIME ZONE;

-- 2. Task Execution additions
ALTER TABLE task_executions
    ADD COLUMN failure_category VARCHAR(100),
    ADD COLUMN retryable BOOLEAN;

-- 3. Workflow Execution additions
ALTER TABLE workflow_executions
    ADD COLUMN cancellation_reason VARCHAR(255),
    ADD COLUMN cancellation_requested_by VARCHAR(100);
