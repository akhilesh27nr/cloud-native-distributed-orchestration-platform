package com.platform.controlplane.domain;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "workflow_executions")
public class WorkflowExecution {

    public enum TriggerType {
        MANUAL,
        SCHEDULED,
        API,
        RETRY
    }

    public enum WorkflowStatus {
        CREATED,
        RUNNING,
        SUCCEEDED,
        FAILED,
        CANCELLATION_REQUESTED,
        CANCELLING,
        CANCELLED,
        CANCELLATION_FAILED,
        COMPENSATION_REQUIRED,
        COMPENSATING,
        COMPENSATED,
        COMPENSATION_FAILED,
        PAUSED,
        RESUMING
    }

    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "namespace_id", nullable = false)
    private Namespace namespace;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "workflow_version_id", nullable = false)
    private WorkflowDefinitionVersion workflowVersion;

    @Enumerated(EnumType.STRING)
    @Column(name = "trigger_type", nullable = false, length = 50)
    private TriggerType triggerType;

    @Column(name = "requested_by")
    private String requestedBy;

    @Column(name = "idempotency_key")
    private String idempotencyKey;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 50)
    private WorkflowStatus status = WorkflowStatus.CREATED;

    @Column(name = "input_payload", columnDefinition = "TEXT")
    private String inputPayload;

    @Column(name = "started_at")
    private OffsetDateTime startedAt;

    @Column(name = "finished_at")
    private OffsetDateTime finishedAt;

    @Column(name = "failure_code", length = 100)
    private String failureCode;

    @Column(name = "failure_message", columnDefinition = "TEXT")
    private String failureMessage;

    @Column(name = "cancellation_reason", length = 255)
    private String cancellationReason;

    @Column(name = "cancellation_requested_by", length = 100)
    private String cancellationRequestedBy;

    @Column(name = "duration_ms")
    private Long durationMs;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt = OffsetDateTime.now();

    @Version
    @Column(name = "version", nullable = false)
    private Long version = 0L;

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

    @Column(name = "tenant_id")
    private UUID tenantId;

    @Column(name = "is_simulation", nullable = false)
    private boolean isSimulation = false;

    @Column(name = "replay_of_execution_id")
    private UUID replayOfExecutionId;

    public WorkflowExecution() {
        this.id = UUID.randomUUID();
    }

    public UUID getTenantId() { return tenantId; }
    public void setTenantId(UUID tenantId) { this.tenantId = tenantId; }

    public boolean isSimulation() { return isSimulation; }
    public void setSimulation(boolean simulation) { isSimulation = simulation; }

    public UUID getReplayOfExecutionId() { return replayOfExecutionId; }
    public void setReplayOfExecutionId(UUID replayOfExecutionId) { this.replayOfExecutionId = replayOfExecutionId; }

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

    public WorkflowDefinitionVersion getWorkflowVersion() {
        return workflowVersion;
    }

    public void setWorkflowVersion(WorkflowDefinitionVersion workflowVersion) {
        this.workflowVersion = workflowVersion;
    }

    public TriggerType getTriggerType() {
        return triggerType;
    }

    public void setTriggerType(TriggerType triggerType) {
        this.triggerType = triggerType;
    }

    public String getRequestedBy() {
        return requestedBy;
    }

    public void setRequestedBy(String requestedBy) {
        this.requestedBy = requestedBy;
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

    public String getIdempotencyKey() {
        return idempotencyKey;
    }

    public void setIdempotencyKey(String idempotencyKey) {
        this.idempotencyKey = idempotencyKey;
    }

    public WorkflowStatus getStatus() {
        return status;
    }

    public void setStatus(WorkflowStatus status) {
        this.status = status;
    }

    public String getInputPayload() {
        return inputPayload;
    }

    public void setInputPayload(String inputPayload) {
        this.inputPayload = inputPayload;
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

    public String getFailureCode() {
        return failureCode;
    }

    public void setFailureCode(String failureCode) {
        this.failureCode = failureCode;
    }

    public String getFailureMessage() {
        return failureMessage;
    }

    public void setFailureMessage(String failureMessage) {
        this.failureMessage = failureMessage;
    }

    public Long getDurationMs() {
        return durationMs;
    }

    public void setDurationMs(Long durationMs) {
        this.durationMs = durationMs;
    }

    public OffsetDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(OffsetDateTime createdAt) {
        this.createdAt = createdAt;
    }

    public Long getVersion() {
        return version;
    }

    public void setVersion(Long version) {
        this.version = version;
    }

    public String getCancellationReason() { return cancellationReason; }
    public void setCancellationReason(String cancellationReason) { this.cancellationReason = cancellationReason; }

    public String getCancellationRequestedBy() { return cancellationRequestedBy; }
    public void setCancellationRequestedBy(String cancellationRequestedBy) { this.cancellationRequestedBy = cancellationRequestedBy; }
}
