package com.platform.controlplane.domain;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "platform_alerts")
public class PlatformAlert {

    public enum AlertSeverity {
        CRITICAL, HIGH, MEDIUM, LOW
    }

    public enum AlertSource {
        WORKER, QUEUE, RABBITMQ, DATABASE, REDIS, WORKFLOW, SECURITY, SYSTEM
    }

    public enum AlertStatus {
        OPEN, ACKNOWLEDGED, RESOLVED
    }

    @Id
    private UUID id = UUID.randomUUID();

    @Column(name = "tenant_id", nullable = false)
    private String tenantId;

    @Column(name = "namespace_id")
    private UUID namespaceId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private AlertSeverity severity;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private AlertSource source;

    @Column(nullable = false)
    private String title;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(name = "related_resource_id")
    private String relatedResourceId;

    @Column(name = "suggested_action", columnDefinition = "TEXT")
    private String suggestedAction;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private AlertStatus status = AlertStatus.OPEN;

    @Column(name = "assigned_to")
    private String assignedTo;

    @Column(name = "escalation_level", nullable = false)
    private Integer escalationLevel = 0;

    @Column(name = "trace_id")
    private String traceId;

    @Column(name = "correlation_id")
    private String correlationId;

    @Column(name = "error_details", columnDefinition = "TEXT")
    private String errorDetails;

    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt = OffsetDateTime.now();

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt = OffsetDateTime.now();

    @PreUpdate
    public void preUpdate() {
        this.updatedAt = OffsetDateTime.now();
    }

    // Default constructor for JPA
    protected PlatformAlert() {}

    public PlatformAlert(String tenantId, UUID namespaceId, AlertSeverity severity, AlertSource source, 
                         String title, String description, String relatedResourceId, String suggestedAction) {
        this.tenantId = tenantId;
        this.namespaceId = namespaceId;
        this.severity = severity;
        this.source = source;
        this.title = title;
        this.description = description;
        this.relatedResourceId = relatedResourceId;
        this.suggestedAction = suggestedAction;
    }

    public UUID getId() { return id; }
    public String getTenantId() { return tenantId; }
    public UUID getNamespaceId() { return namespaceId; }
    public AlertSeverity getSeverity() { return severity; }
    public AlertSource getSource() { return source; }
    public String getTitle() { return title; }
    public String getDescription() { return description; }
    public String getRelatedResourceId() { return relatedResourceId; }
    public String getSuggestedAction() { return suggestedAction; }
    public AlertStatus getStatus() { return status; }
    public String getAssignedTo() { return assignedTo; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
    public OffsetDateTime getUpdatedAt() { return updatedAt; }

    public void setStatus(AlertStatus status) { this.status = status; }
    public void setAssignedTo(String assignedTo) { this.assignedTo = assignedTo; }

    public Integer getEscalationLevel() { return escalationLevel; }
    public void setEscalationLevel(Integer escalationLevel) { this.escalationLevel = escalationLevel; }
    
    public String getTraceId() { return traceId; }
    public void setTraceId(String traceId) { this.traceId = traceId; }
    
    public String getCorrelationId() { return correlationId; }
    public void setCorrelationId(String correlationId) { this.correlationId = correlationId; }
    
    public String getErrorDetails() { return errorDetails; }
    public void setErrorDetails(String errorDetails) { this.errorDetails = errorDetails; }
}
