-- Migration V18: Enterprise Intelligence Features

-- 1. Business Rules Engine
CREATE TABLE business_rules (
    id UUID PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    condition_expression TEXT NOT NULL,
    action_type VARCHAR(100) NOT NULL,
    action_payload TEXT,
    priority INT DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    tenant_id UUID,
    namespace_id UUID,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Dynamic Workflow Variables
CREATE TABLE workflow_variables (
    id UUID PRIMARY KEY,
    workflow_execution_id UUID NOT NULL REFERENCES workflow_executions(id) ON DELETE CASCADE,
    variable_key VARCHAR(255) NOT NULL,
    variable_value TEXT,
    variable_type VARCHAR(50) NOT NULL, -- STRING, NUMBER, BOOLEAN, JSON, SECRET
    is_secret BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(workflow_execution_id, variable_key)
);

-- 3. Workflow Checkpoints
CREATE TABLE workflow_checkpoints (
    id UUID PRIMARY KEY,
    workflow_execution_id UUID NOT NULL REFERENCES workflow_executions(id) ON DELETE CASCADE,
    checkpoint_name VARCHAR(255) NOT NULL,
    state_payload TEXT NOT NULL,
    created_by VARCHAR(100),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 4. Automation Center Actions & Audits
CREATE TABLE automation_actions (
    id UUID PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    trigger_type VARCHAR(100) NOT NULL,
    action_type VARCHAR(100) NOT NULL,
    action_configuration TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    tenant_id UUID,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE automation_audits (
    id UUID PRIMARY KEY,
    automation_action_id UUID REFERENCES automation_actions(id) ON DELETE SET NULL,
    execution_status VARCHAR(50) NOT NULL,
    execution_result TEXT,
    triggered_by VARCHAR(100),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_biz_rules_tenant ON business_rules(tenant_id);
CREATE INDEX idx_wf_vars_exec ON workflow_variables(workflow_execution_id);
CREATE INDEX idx_wf_checkpoints_exec ON workflow_checkpoints(workflow_execution_id);
