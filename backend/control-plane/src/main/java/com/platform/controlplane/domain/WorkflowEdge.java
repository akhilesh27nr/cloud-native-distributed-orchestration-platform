package com.platform.controlplane.domain;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "workflow_edges",
       uniqueConstraints = @UniqueConstraint(columnNames = {"workflow_version_id", "source_node_id", "target_node_id"}))
public class WorkflowEdge {

    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "workflow_version_id", nullable = false)
    private WorkflowDefinitionVersion workflowVersion;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "source_node_id", nullable = false)
    private WorkflowNode sourceNode;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "target_node_id", nullable = false)
    private WorkflowNode targetNode;

    @Column(name = "outcome_condition")
    private String outcomeCondition;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt = OffsetDateTime.now();

    public WorkflowEdge() {
        this.id = UUID.randomUUID();
    }

    public WorkflowEdge(WorkflowDefinitionVersion workflowVersion, WorkflowNode sourceNode, WorkflowNode targetNode) {
        this();
        this.workflowVersion = workflowVersion;
        this.sourceNode = sourceNode;
        this.targetNode = targetNode;
    }

    // Getters and Setters
    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
    }

    public WorkflowDefinitionVersion getWorkflowVersion() {
        return workflowVersion;
    }

    public void setWorkflowVersion(WorkflowDefinitionVersion workflowVersion) {
        this.workflowVersion = workflowVersion;
    }

    public WorkflowNode getSourceNode() {
        return sourceNode;
    }

    public void setSourceNode(WorkflowNode sourceNode) {
        this.sourceNode = sourceNode;
    }

    public WorkflowNode getTargetNode() {
        return targetNode;
    }

    public void setTargetNode(WorkflowNode targetNode) {
        this.targetNode = targetNode;
    }

    public String getOutcomeCondition() {
        return outcomeCondition;
    }

    public void setOutcomeCondition(String outcomeCondition) {
        this.outcomeCondition = outcomeCondition;
    }

    public OffsetDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(OffsetDateTime createdAt) {
        this.createdAt = createdAt;
    }
}
