package com.platform.controlplane.domain;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "workflow_variables", uniqueConstraints = {
    @UniqueConstraint(columnNames = {"workflow_execution_id", "variable_key"})
})
public class WorkflowVariable {

    @Id
    private UUID id = UUID.randomUUID();

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "workflow_execution_id", nullable = false)
    private WorkflowExecution workflowExecution;

    @Column(name = "variable_key", nullable = false)
    private String variableKey;

    @Column(name = "variable_value", columnDefinition = "TEXT")
    private String variableValue;

    @Column(name = "variable_type", nullable = false)
    private String variableType;

    @Column(name = "is_secret")
    private boolean isSecret = false;

    @Column(name = "created_at")
    private OffsetDateTime createdAt = OffsetDateTime.now();

    @Column(name = "updated_at")
    private OffsetDateTime updatedAt = OffsetDateTime.now();

    // Getters and Setters
    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }

    public WorkflowExecution getWorkflowExecution() { return workflowExecution; }
    public void setWorkflowExecution(WorkflowExecution workflowExecution) { this.workflowExecution = workflowExecution; }

    public String getVariableKey() { return variableKey; }
    public void setVariableKey(String variableKey) { this.variableKey = variableKey; }

    public String getVariableValue() { return variableValue; }
    public void setVariableValue(String variableValue) { this.variableValue = variableValue; }

    public String getVariableType() { return variableType; }
    public void setVariableType(String variableType) { this.variableType = variableType; }

    public boolean isSecret() { return isSecret; }
    public void setSecret(boolean secret) { isSecret = secret; }

    public OffsetDateTime getCreatedAt() { return createdAt; }
    public OffsetDateTime getUpdatedAt() { return updatedAt; }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = OffsetDateTime.now();
    }
}
