package com.platform.controlplane.domain;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "platform_notifications")
public class PlatformNotification {

    @Id
    private UUID id = UUID.randomUUID();

    @Column(name = "user_id")
    private String userId;

    @Column(name = "tenant_id", nullable = false)
    private String tenantId;

    @Column(nullable = false)
    private String type; // e.g., ORDER_CREATED, WORKFLOW_FAILED

    @Column(nullable = false)
    private String title;

    @Column(columnDefinition = "TEXT")
    private String message;

    @Column(nullable = false)
    private String severity; // CRITICAL, WARNING, INFO

    @Column(nullable = false)
    private String status = "CREATED"; // CREATED, QUEUED, SENT, DELIVERED, READ, FAILED, RETRIED, EXPIRED

    @Column(name = "is_read", nullable = false)
    private boolean read = false;

    @Column(name = "related_resource_type")
    private String relatedResourceType;

    @Column(name = "related_resource_id")
    private String relatedResourceId;

    @Column(name = "event_id")
    private String eventId; // To ensure idempotency

    @Column(name = "error_reason", columnDefinition = "TEXT")
    private String errorReason;

    @Column(name = "attempt_count")
    private int attemptCount = 0;

    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt = OffsetDateTime.now();
    
    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt = OffsetDateTime.now();

    protected PlatformNotification() {}

    public PlatformNotification(String userId, String tenantId, String type, String title, String message, String severity, String eventId) {
        this.userId = userId;
        this.tenantId = tenantId;
        this.type = type;
        this.title = title;
        this.message = message;
        this.severity = severity;
        this.eventId = eventId;
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = OffsetDateTime.now();
    }

    public UUID getId() { return id; }
    public String getUserId() { return userId; }
    public String getTenantId() { return tenantId; }
    public String getType() { return type; }
    public String getTitle() { return title; }
    public String getMessage() { return message; }
    public String getSeverity() { return severity; }
    
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public boolean isRead() { return read; }
    public void setRead(boolean read) { 
        this.read = read; 
        if (read) this.status = "READ";
    }

    public String getRelatedResourceType() { return relatedResourceType; }
    public void setRelatedResourceType(String relatedResourceType) { this.relatedResourceType = relatedResourceType; }
    
    public String getRelatedResourceId() { return relatedResourceId; }
    public void setRelatedResourceId(String relatedResourceId) { this.relatedResourceId = relatedResourceId; }
    
    public String getEventId() { return eventId; }
    
    public String getErrorReason() { return errorReason; }
    public void setErrorReason(String errorReason) { this.errorReason = errorReason; }
    
    public int getAttemptCount() { return attemptCount; }
    public void setAttemptCount(int attemptCount) { this.attemptCount = attemptCount; }

    public OffsetDateTime getCreatedAt() { return createdAt; }
    public OffsetDateTime getUpdatedAt() { return updatedAt; }
}
