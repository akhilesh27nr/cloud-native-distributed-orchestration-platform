package com.platform.controlplane.domain;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "workflow_node_executions",
       uniqueConstraints = @UniqueConstraint(columnNames = {"workflow_execution_id", "workflow_node_id"}))
public class WorkflowNodeExecution {

    public enum NodeStatus {
        BLOCKED,
        READY,
        QUEUED,
        RUNNING,
        WAITING_FOR_INPUT,
        RETRY_WAIT,
        RETRY_SCHEDULED,
        RETRYING,
        RETRY_EXHAUSTED,
        SUCCEEDED,
        FAILED,
        CANCELLED,
        SKIPPED
    }

    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "workflow_execution_id", nullable = false)
    private WorkflowExecution workflowExecution;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "workflow_node_id", nullable = false)
    private WorkflowNode workflowNode;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 50)
    private NodeStatus status = NodeStatus.BLOCKED;

    @Column(name = "resolved_input", columnDefinition = "TEXT")
    private String resolvedInput;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "latest_task_execution_id")
    private TaskExecution latestTaskExecution;

    @Column(name = "attempt_count", nullable = false)
    private int attemptCount = 0;

    @Column(name = "ready_at")
    private OffsetDateTime readyAt;

    @Column(name = "started_at")
    private OffsetDateTime startedAt;

    @Column(name = "finished_at")
    private OffsetDateTime finishedAt;

    @Column(name = "skip_reason")
    private String skipReason;

    @Version
    @Column(name = "version", nullable = false)
    private Long version = 0L;

    public WorkflowNodeExecution() {
        this.id = UUID.randomUUID();
    }

    public WorkflowNodeExecution(WorkflowExecution workflowExecution, WorkflowNode workflowNode, NodeStatus status) {
        this();
        this.workflowExecution = workflowExecution;
        this.workflowNode = workflowNode;
        this.status = status;
        if (status == NodeStatus.READY) {
            this.readyAt = OffsetDateTime.now();
        }
    }

        @Column(name = "tenant_id")
    private UUID tenantId;

    @Column(name = "output_payload", columnDefinition = "TEXT")
    private String outputPayload;

    @Column(name = "worker_id", length = 100)
    private String workerId;

    @Column(name = "task_execution_id")
    private UUID taskExecutionId;

    @Column(name = "lease_token_hash", length = 255)
    private String leaseTokenHash;

    @Column(name = "completed_at")
    private OffsetDateTime completedAt;

    @Column(name = "correlation_id", length = 100)
    private String correlationId;

    @Column(name = "failure_code", length = 100)
    private String failureCode;

    @Column(name = "failure_category", length = 100)
    private String failureCategory;

    @Column(name = "failure_message", columnDefinition = "TEXT")
    private String failureMessage;

    @Column(name = "retryable")
    private Boolean retryable;

    @Column(name = "failed_at")
    private OffsetDateTime failedAt;

    @Column(name = "waiting_reason", length = 255)
    private String waitingReason;

    @Column(name = "required_input_type", length = 100)
    private String requiredInputType;

    @Column(name = "available_actions", columnDefinition = "TEXT")
    private String availableActions;

    @Column(name = "timeout_rules", columnDefinition = "TEXT")
    private String timeoutRules;

    @Column(name = "next_retry_at")
    private OffsetDateTime nextRetryAt;

    public UUID getTenantId() { return tenantId; }
    public void setTenantId(UUID tenantId) { this.tenantId = tenantId; }

    public UUID getTaskExecutionId() { return taskExecutionId; }
    public void setTaskExecutionId(UUID taskExecutionId) { this.taskExecutionId = taskExecutionId; }

    public String getLeaseTokenHash() { return leaseTokenHash; }
    public void setLeaseTokenHash(String leaseTokenHash) { this.leaseTokenHash = leaseTokenHash; }

    // Getters and Setters
    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
    }

    public WorkflowExecution getWorkflowExecution() {
        return workflowExecution;
    }

    public void setWorkflowExecution(WorkflowExecution workflowExecution) {
        this.workflowExecution = workflowExecution;
    }

    public WorkflowNode getWorkflowNode() {
        return workflowNode;
    }

    public void setWorkflowNode(WorkflowNode workflowNode) {
        this.workflowNode = workflowNode;
    }

    public NodeStatus getStatus() {
        return status;
    }

    public void setStatus(NodeStatus status) {
        this.status = status;
    }

    public String getResolvedInput() {
        return resolvedInput;
    }

    public void setResolvedInput(String resolvedInput) {
        this.resolvedInput = resolvedInput;
    }

    public TaskExecution getLatestTaskExecution() {
        return latestTaskExecution;
    }

    public void setLatestTaskExecution(TaskExecution latestTaskExecution) {
        this.latestTaskExecution = latestTaskExecution;
    }

    public String getOutputPayload() { return outputPayload; }
    public void setOutputPayload(String outputPayload) { this.outputPayload = outputPayload; }

    public String getWorkerId() { return workerId; }
    public void setWorkerId(String workerId) { this.workerId = workerId; }

    public OffsetDateTime getCompletedAt() { return completedAt; }
    public void setCompletedAt(OffsetDateTime completedAt) { this.completedAt = completedAt; }

    public String getCorrelationId() { return correlationId; }
    public void setCorrelationId(String correlationId) { this.correlationId = correlationId; }

    public int getAttemptCount() {
        return attemptCount;
    }

    public void setAttemptCount(int attemptCount) {
        this.attemptCount = attemptCount;
    }

    public OffsetDateTime getReadyAt() {
        return readyAt;
    }

    public void setReadyAt(OffsetDateTime readyAt) {
        this.readyAt = readyAt;
    }

    public OffsetDateTime getStartedAt() {
        return startedAt;
    }

    public void setStartedAt(OffsetDateTime startedAt) {
        this.startedAt = startedAt;
    }

    public OffsetDateTime getFinishedAt() {
        return finishedAt;
    }

    public void setFinishedAt(OffsetDateTime finishedAt) {
        this.finishedAt = finishedAt;
    }

    public String getSkipReason() {
        return skipReason;
    }

    public void setSkipReason(String skipReason) {
        this.skipReason = skipReason;
    }

    public Long getVersion() {
        return version;
    }

    public void setVersion(Long version) {
        this.version = version;
    }

    public String getFailureCode() { return failureCode; }
    public void setFailureCode(String failureCode) { this.failureCode = failureCode; }

    public String getFailureCategory() { return failureCategory; }
    public void setFailureCategory(String failureCategory) { this.failureCategory = failureCategory; }

    public String getFailureMessage() { return failureMessage; }
    public void setFailureMessage(String failureMessage) { this.failureMessage = failureMessage; }

    public Boolean getRetryable() { return retryable; }
    public void setRetryable(Boolean retryable) { this.retryable = retryable; }

    public OffsetDateTime getFailedAt() { return failedAt; }
    public void setFailedAt(OffsetDateTime failedAt) { this.failedAt = failedAt; }

    public String getWaitingReason() { return waitingReason; }
    public void setWaitingReason(String waitingReason) { this.waitingReason = waitingReason; }

    public String getRequiredInputType() { return requiredInputType; }
    public void setRequiredInputType(String requiredInputType) { this.requiredInputType = requiredInputType; }

    public String getAvailableActions() { return availableActions; }
    public void setAvailableActions(String availableActions) { this.availableActions = availableActions; }

    public String getTimeoutRules() { return timeoutRules; }
    public void setTimeoutRules(String timeoutRules) { this.timeoutRules = timeoutRules; }

    public OffsetDateTime getNextRetryAt() { return nextRetryAt; }
    public void setNextRetryAt(OffsetDateTime nextRetryAt) { this.nextRetryAt = nextRetryAt; }
}
