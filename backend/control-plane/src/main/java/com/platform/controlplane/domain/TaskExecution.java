package com.platform.controlplane.domain;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "task_executions")
public class TaskExecution {

    public enum TaskStatus {
        CREATED,
        QUEUED,
        DISPATCH_PENDING,
        DISPATCHED,
        CLAIMED,
        RUNNING,
        WAITING_FOR_EVENT,
        RETRY_WAIT,
        CANCEL_REQUESTED,
        SUCCEEDED,
        FAILED,
        CANCELLED,
        TIMED_OUT,
        LOST,
        SKIPPED
    }

    public enum FailureType {
        TASK,
        INFRASTRUCTURE,
        TIMEOUT,
        CANCELLATION,
        VALIDATION,
        LOST_WORKER
    }

    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "namespace_id", nullable = false)
    private Namespace namespace;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "task_version_id", nullable = false)
    private TaskDefinitionVersion taskVersion;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "workflow_execution_id")
    private WorkflowExecution workflowExecution;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "workflow_node_execution_id")
    private WorkflowNodeExecution workflowNodeExecution;

    @Column(name = "trigger_type", nullable = false, length = 50)
    private String triggerType;

    @Column(name = "requested_by")
    private String requestedBy;

    @Column(name = "idempotency_key")
    private String idempotencyKey;

    @Column(name = "root_execution_id")
    private UUID rootExecutionId;

    @Column(name = "parent_execution_id")
    private UUID parentExecutionId;

    @Column(name = "attempt_number", nullable = false)
    private int attemptNumber = 1;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 50)
    private TaskStatus status = TaskStatus.CREATED;

    @Column(name = "priority", nullable = false)
    private int priority = 0;

    @Column(name = "queue_key", nullable = false, length = 100)
    private String queueKey;

    @Column(name = "input_payload", columnDefinition = "TEXT")
    private String inputPayload;

    @Column(name = "worker_id")
    private UUID workerId;

    @Column(name = "lease_token_hash")
    private String leaseTokenHash;

    @Column(name = "lease_expires_at")
    private OffsetDateTime leaseExpiresAt;

    @Column(name = "last_heartbeat_at")
    private OffsetDateTime lastHeartbeatAt;

    @Column(name = "queued_at", nullable = false)
    private OffsetDateTime queuedAt = OffsetDateTime.now();

    @Column(name = "business_reference_id")
    private String businessReferenceId;
    
    @Column(name = "business_reference_type", length = 100)
    private String businessReferenceType;

    @Column(name = "customer_id", length = 100)
    private String customerId;

    @Column(name = "session_id", length = 100)
    private String sessionId;

    @Column(name = "order_id", length = 100)
    private String orderId;

    @Column(name = "package_id", length = 100)
    private String packageId;

    @Column(name = "shipping_label_id", length = 100)
    private String shippingLabelId;

    @Column(name = "tracking_id", length = 100)
    private String trackingId;

    @Column(name = "source_application")
    private String sourceApplication;

    @Column(name = "dispatched_at")
    private OffsetDateTime dispatchedAt;

    @Column(name = "started_at")
    private OffsetDateTime startedAt;

    @Column(name = "finished_at")
    private OffsetDateTime finishedAt;

    @Column(name = "timeout_seconds", nullable = false)
    private int timeoutSeconds;

    @Column(name = "exit_code")
    private Integer exitCode;

    @Enumerated(EnumType.STRING)
    @Column(name = "failure_type", length = 50)
    private FailureType failureType;

    @Column(name = "failure_code", length = 100)
    private String failureCode;

    @Column(name = "failure_category", length = 100)
    private String failureCategory;

    @Column(name = "retryable")
    private Boolean retryable;

    @Column(name = "failure_message", columnDefinition = "TEXT")
    private String failureMessage;

    @Column(name = "progress_percent", nullable = false)
    private int progressPercent = 0;

    @Column(name = "result_summary", columnDefinition = "TEXT")
    private String resultSummary; // JSON

    @Column(name = "duration_ms")
    private Long durationMs;

    @Column(name = "cancel_requested_at")
    private OffsetDateTime cancelRequestedAt;

    @Version
    @Column(name = "version", nullable = false)
    private Long version = 0L;

    public TaskExecution() {
        this.id = UUID.randomUUID();
    }

    public TaskExecution(Namespace namespace, TaskDefinitionVersion taskVersion, String triggerType, 
                         String requestedBy, String inputPayload) {
        this();
        this.namespace = namespace;
        this.taskVersion = taskVersion;
        this.triggerType = triggerType;
        this.requestedBy = requestedBy;
        this.inputPayload = inputPayload;
        this.timeoutSeconds = taskVersion.getTimeoutSeconds();
        this.queueKey = taskVersion.getQueueKey();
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

    public Namespace getNamespace() {
        return namespace;
    }

    public void setNamespace(Namespace namespace) {
        this.namespace = namespace;
    }

    public TaskDefinitionVersion getTaskVersion() {
        return taskVersion;
    }

    public void setTaskVersion(TaskDefinitionVersion taskVersion) {
        this.taskVersion = taskVersion;
    }

    public WorkflowExecution getWorkflowExecution() {
        return workflowExecution;
    }

    public void setWorkflowExecution(WorkflowExecution workflowExecution) {
        this.workflowExecution = workflowExecution;
    }

    public WorkflowNodeExecution getWorkflowNodeExecution() {
        return workflowNodeExecution;
    }

    public void setWorkflowNodeExecution(WorkflowNodeExecution workflowNodeExecution) {
        this.workflowNodeExecution = workflowNodeExecution;
    }

    public String getTriggerType() {
        return triggerType;
    }

    public void setTriggerType(String triggerType) {
        this.triggerType = triggerType;
    }

    public String getRequestedBy() {
        return requestedBy;
    }

    public void setRequestedBy(String requestedBy) {
        this.requestedBy = requestedBy;
    }

    public String getIdempotencyKey() {
        return idempotencyKey;
    }

    public void setIdempotencyKey(String idempotencyKey) {
        this.idempotencyKey = idempotencyKey;
    }

    public UUID getRootExecutionId() {
        return rootExecutionId;
    }

    public void setRootExecutionId(UUID rootExecutionId) {
        this.rootExecutionId = rootExecutionId;
    }

    public UUID getParentExecutionId() {
        return parentExecutionId;
    }

    public void setParentExecutionId(UUID parentExecutionId) {
        this.parentExecutionId = parentExecutionId;
    }

    public int getAttemptNumber() {
        return attemptNumber;
    }

    public void setAttemptNumber(int attemptNumber) {
        this.attemptNumber = attemptNumber;
    }

    public TaskStatus getStatus() {
        return status;
    }

    public void setStatus(TaskStatus status) {
        this.status = status;
    }

    public int getPriority() {
        return priority;
    }

    public void setPriority(int priority) {
        this.priority = priority;
    }

    public String getQueueKey() {
        return queueKey;
    }

    public void setQueueKey(String queueKey) {
        this.queueKey = queueKey;
    }

    public String getInputPayload() {
        return inputPayload;
    }

    public void setInputPayload(String inputPayload) {
        this.inputPayload = inputPayload;
    }

    public UUID getWorkerId() {
        return workerId;
    }

    public void setWorkerId(UUID workerId) {
        this.workerId = workerId;
    }

    public String getLeaseTokenHash() {
        return leaseTokenHash;
    }

    public void setLeaseTokenHash(String leaseTokenHash) {
        this.leaseTokenHash = leaseTokenHash;
    }

    public OffsetDateTime getLeaseExpiresAt() {
        return leaseExpiresAt;
    }

    public void setLeaseExpiresAt(OffsetDateTime leaseExpiresAt) {
        this.leaseExpiresAt = leaseExpiresAt;
    }

    public OffsetDateTime getLastHeartbeatAt() {
        return lastHeartbeatAt;
    }

    public void setLastHeartbeatAt(OffsetDateTime lastHeartbeatAt) {
        this.lastHeartbeatAt = lastHeartbeatAt;
    }

    public OffsetDateTime getQueuedAt() {
        return queuedAt;
    }

    public void setQueuedAt(OffsetDateTime queuedAt) {
        this.queuedAt = queuedAt;
    }

    public String getBusinessReferenceId() {
        return businessReferenceId;
    }

    public void setBusinessReferenceId(String businessReferenceId) {
        this.businessReferenceId = businessReferenceId;
    }
    
    public String getBusinessReferenceType() { return businessReferenceType; }
    public void setBusinessReferenceType(String businessReferenceType) { this.businessReferenceType = businessReferenceType; }
    public String getCustomerId() { return customerId; }
    public void setCustomerId(String customerId) { this.customerId = customerId; }
    public String getSessionId() { return sessionId; }
    public void setSessionId(String sessionId) { this.sessionId = sessionId; }
    public String getOrderId() { return orderId; }
    public void setOrderId(String orderId) { this.orderId = orderId; }
    public String getPackageId() { return packageId; }
    public void setPackageId(String packageId) { this.packageId = packageId; }
    
    public String getShippingLabelId() { return shippingLabelId; }
    public void setShippingLabelId(String shippingLabelId) { this.shippingLabelId = shippingLabelId; }

    public String getTrackingId() { return trackingId; }
    public void setTrackingId(String trackingId) { this.trackingId = trackingId; }

    public String getSourceApplication() {
        return sourceApplication;
    }

    public void setSourceApplication(String sourceApplication) {
        this.sourceApplication = sourceApplication;
    }

    public OffsetDateTime getDispatchedAt() {
        return dispatchedAt;
    }

    public void setDispatchedAt(OffsetDateTime dispatchedAt) {
        this.dispatchedAt = dispatchedAt;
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

    public int getTimeoutSeconds() {
        return timeoutSeconds;
    }

    public void setTimeoutSeconds(int timeoutSeconds) {
        this.timeoutSeconds = timeoutSeconds;
    }

    public Integer getExitCode() {
        return exitCode;
    }

    public void setExitCode(Integer exitCode) {
        this.exitCode = exitCode;
    }

    public FailureType getFailureType() {
        return failureType;
    }

    public void setFailureType(FailureType failureType) {
        this.failureType = failureType;
    }

    public String getFailureCode() { return failureCode; }
    public void setFailureCode(String failureCode) { this.failureCode = failureCode; }

    public String getFailureCategory() { return failureCategory; }
    public void setFailureCategory(String failureCategory) { this.failureCategory = failureCategory; }

    public Boolean getRetryable() { return retryable; }
    public void setRetryable(Boolean retryable) { this.retryable = retryable; }

    public String getFailureMessage() {
        return failureMessage;
    }

    public void setFailureMessage(String failureMessage) {
        this.failureMessage = failureMessage;
    }

    public int getProgressPercent() {
        return progressPercent;
    }

    public void setProgressPercent(int progressPercent) {
        this.progressPercent = progressPercent;
    }

    public String getResultSummary() {
        return resultSummary;
    }

    public void setResultSummary(String resultSummary) {
        this.resultSummary = resultSummary;
    }

    public Long getDurationMs() {
        return durationMs;
    }

    public void setDurationMs(Long durationMs) {
        this.durationMs = durationMs;
    }

    public OffsetDateTime getCancelRequestedAt() {
        return cancelRequestedAt;
    }

    public void setCancelRequestedAt(OffsetDateTime cancelRequestedAt) {
        this.cancelRequestedAt = cancelRequestedAt;
    }

    public Long getVersion() {
        return version;
    }

    public void setVersion(Long version) {
        this.version = version;
    }
}
