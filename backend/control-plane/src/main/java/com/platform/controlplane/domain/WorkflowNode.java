package com.platform.controlplane.domain;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "workflow_nodes",
       uniqueConstraints = @UniqueConstraint(columnNames = {"workflow_version_id", "node_key"}))
public class WorkflowNode {

    public enum DependencyRule {
        ALL_SUCCESS,
        ALL_DONE,
        ANY_SUCCESS
    }

    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "workflow_version_id", nullable = false)
    private WorkflowDefinitionVersion workflowVersion;

    @Column(name = "node_key", nullable = false, length = 100)
    private String nodeKey;

    @Column(name = "display_name", nullable = false)
    private String displayName;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "task_definition_id", nullable = false)
    private TaskDefinition taskDefinition;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "task_version_id")
    private TaskDefinitionVersion taskVersion;

    @Enumerated(EnumType.STRING)
    @Column(name = "dependency_rule", nullable = false, length = 50)
    private DependencyRule dependencyRule = DependencyRule.ALL_SUCCESS;

    @Column(name = "input_mapping", columnDefinition = "TEXT")
    private String inputMapping;

    @Column(name = "condition_expression", columnDefinition = "TEXT")
    private String conditionExpression;

    @Column(name = "retry_policy_override", columnDefinition = "TEXT")
    private String retryPolicyOverride;

    @Column(name = "timeout_override")
    private Integer timeoutOverride;

    @Column(name = "continue_on_failure", nullable = false)
    private boolean continueOnFailure = false;

    @Column(name = "position_x")
    private Double positionX;

    @Column(name = "position_y")
    private Double positionY;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt = OffsetDateTime.now();

    public WorkflowNode() {
        this.id = UUID.randomUUID();
    }

        @Column(name = "tenant_id")
    private UUID tenantId;

    public UUID getTenantId() { return tenantId; }
    public void setTenantId(UUID tenantId) { this.tenantId = tenantId; }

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

    public String getNodeKey() {
        return nodeKey;
    }

    public void setNodeKey(String nodeKey) {
        this.nodeKey = nodeKey;
    }

    public String getDisplayName() {
        return displayName;
    }

    public void setDisplayName(String displayName) {
        this.displayName = displayName;
    }

    public TaskDefinition getTaskDefinition() {
        return taskDefinition;
    }

    public void setTaskDefinition(TaskDefinition taskDefinition) {
        this.taskDefinition = taskDefinition;
    }

    public TaskDefinitionVersion getTaskVersion() {
        return taskVersion;
    }

    public void setTaskVersion(TaskDefinitionVersion taskVersion) {
        this.taskVersion = taskVersion;
    }

    public DependencyRule getDependencyRule() {
        return dependencyRule;
    }

    public void setDependencyRule(DependencyRule dependencyRule) {
        this.dependencyRule = dependencyRule;
    }

    public String getInputMapping() {
        return inputMapping;
    }

    public void setInputMapping(String inputMapping) {
        this.inputMapping = inputMapping;
    }

    public String getConditionExpression() {
        return conditionExpression;
    }

    public void setConditionExpression(String conditionExpression) {
        this.conditionExpression = conditionExpression;
    }

    public String getRetryPolicyOverride() {
        return retryPolicyOverride;
    }

    public void setRetryPolicyOverride(String retryPolicyOverride) {
        this.retryPolicyOverride = retryPolicyOverride;
    }

    public Integer getTimeoutOverride() {
        return timeoutOverride;
    }

    public void setTimeoutOverride(Integer timeoutOverride) {
        this.timeoutOverride = timeoutOverride;
    }

    public boolean isContinueOnFailure() {
        return continueOnFailure;
    }

    public void setContinueOnFailure(boolean continueOnFailure) {
        this.continueOnFailure = continueOnFailure;
    }

    public Double getPositionX() {
        return positionX;
    }

    public void setPositionX(Double positionX) {
        this.positionX = positionX;
    }

    public Double getPositionY() {
        return positionY;
    }

    public void setPositionY(Double positionY) {
        this.positionY = positionY;
    }

    public OffsetDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(OffsetDateTime createdAt) {
        this.createdAt = createdAt;
    }
}
