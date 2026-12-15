package com.platform.controlplane.domain;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "workflow_checkpoints")
public class WorkflowCheckpoint {

    @Id
    private UUID id = UUID.randomUUID();

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "workflow_execution_id", nullable = false)
    private WorkflowExecution workflowExecution;

    @Column(name = "checkpoint_name", nullable = false)
    private String checkpointName;

    @Column(name = "state_payload", nullable = false, columnDefinition = "TEXT")
    private String statePayload;

    @Column(name = "created_by")
    private String createdBy;

    @Column(name = "created_at")
    private OffsetDateTime createdAt = OffsetDateTime.now();

    // Getters and Setters
    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }

    public WorkflowExecution getWorkflowExecution() { return workflowExecution; }
    public void setWorkflowExecution(WorkflowExecution workflowExecution) { this.workflowExecution = workflowExecution; }

    public String getCheckpointName() { return checkpointName; }
    public void setCheckpointName(String checkpointName) { this.checkpointName = checkpointName; }

    public String getStatePayload() { return statePayload; }
    public void setStatePayload(String statePayload) { this.statePayload = statePayload; }

    public String getCreatedBy() { return createdBy; }
    public void setCreatedBy(String createdBy) { this.createdBy = createdBy; }

    public OffsetDateTime getCreatedAt() { return createdAt; }
}
