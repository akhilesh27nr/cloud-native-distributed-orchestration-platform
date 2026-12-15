package com.platform.controlplane.domain;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "workflow_definition_versions",
       uniqueConstraints = @UniqueConstraint(columnNames = {"workflow_definition_id", "version_number"}))
public class WorkflowDefinitionVersion {

    public enum FailureStrategy {
        FAIL_FAST,
        CONTINUE_INDEPENDENT_BRANCHES
    }

    public enum VersionStatus {
        DRAFT,
        ACTIVE,
        DEPRECATED
    }

    @Id
    private UUID id;

    @com.fasterxml.jackson.annotation.JsonIgnore
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "workflow_definition_id", nullable = false)
    private WorkflowDefinition workflowDefinition;

    @Column(name = "version_number", nullable = false)
    private int versionNumber;

    @Column(name = "input_schema", columnDefinition = "TEXT")
    private String inputSchema;

    @Column(name = "default_input", columnDefinition = "TEXT")
    private String defaultInput;

    @Enumerated(EnumType.STRING)
    @Column(name = "failure_strategy", nullable = false, length = 50)
    private FailureStrategy failureStrategy = FailureStrategy.FAIL_FAST;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private VersionStatus status = VersionStatus.DRAFT;

    @Column(name = "max_parallel_nodes", nullable = false)
    private int maxParallelNodes = 10;

    @Column(name = "sla_seconds")
    private Integer slaSeconds;

    @Column(name = "workflow_timeout_seconds", nullable = false)
    private int workflowTimeoutSeconds = 86400;

    @Column(name = "published", nullable = false)
    private boolean published = false;

    @Column(name = "created_by")
    private String createdBy;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt = OffsetDateTime.now();

    public WorkflowDefinitionVersion() {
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

    public WorkflowDefinition getWorkflowDefinition() {
        return workflowDefinition;
    }

    public void setWorkflowDefinition(WorkflowDefinition workflowDefinition) {
        this.workflowDefinition = workflowDefinition;
    }

    public int getVersionNumber() {
        return versionNumber;
    }

    public void setVersionNumber(int versionNumber) {
        this.versionNumber = versionNumber;
    }

    public String getInputSchema() {
        return inputSchema;
    }

    public void setInputSchema(String inputSchema) {
        this.inputSchema = inputSchema;
    }

    public String getDefaultInput() {
        return defaultInput;
    }

    public void setDefaultInput(String defaultInput) {
        this.defaultInput = defaultInput;
    }

    public FailureStrategy getFailureStrategy() {
        return failureStrategy;
    }

    public void setFailureStrategy(FailureStrategy failureStrategy) {
        this.failureStrategy = failureStrategy;
    }

    public int getMaxParallelNodes() {
        return maxParallelNodes;
    }

    public void setMaxParallelNodes(int maxParallelNodes) {
        this.maxParallelNodes = maxParallelNodes;
    }

    public Integer getSlaSeconds() {
        return slaSeconds;
    }

    public void setSlaSeconds(Integer slaSeconds) {
        this.slaSeconds = slaSeconds;
    }

    public boolean isPublished() {
        return published;
    }

    public void setPublished(boolean published) {
        this.published = published;
    }

    public String getCreatedBy() {
        return createdBy;
    }

    public void setCreatedBy(String createdBy) {
        this.createdBy = createdBy;
    }

    public OffsetDateTime getCreatedAt() {
        return createdAt;
    }

    public VersionStatus getStatus() {
        return status;
    }

    public void setStatus(VersionStatus status) {
        this.status = status;
    }

    public int getWorkflowTimeoutSeconds() {
        return workflowTimeoutSeconds;
    }

    public void setWorkflowTimeoutSeconds(int workflowTimeoutSeconds) {
        this.workflowTimeoutSeconds = workflowTimeoutSeconds;
    }
}
