package com.platform.controlplane.domain;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "escalation_policies")
public class EscalationPolicy {

    @Id
    private UUID id = UUID.randomUUID();

    @Column(name = "tenant_id", nullable = false)
    private String tenantId;

    @Column(nullable = false)
    private Integer level;

    @Column(name = "timeout_minutes", nullable = false)
    private Integer timeoutMinutes;

    @Column(name = "target_type", nullable = false)
    private String targetType; // TEAM, OPERATOR

    @Column(name = "target_value", nullable = false)
    private String targetValue;

    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt = OffsetDateTime.now();

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt = OffsetDateTime.now();

    @PreUpdate
    public void preUpdate() {
        this.updatedAt = OffsetDateTime.now();
    }

    protected EscalationPolicy() {}

    public EscalationPolicy(String tenantId, Integer level, Integer timeoutMinutes, 
                            String targetType, String targetValue) {
        this.tenantId = tenantId;
        this.level = level;
        this.timeoutMinutes = timeoutMinutes;
        this.targetType = targetType;
        this.targetValue = targetValue;
    }

    public UUID getId() { return id; }
    public String getTenantId() { return tenantId; }
    public Integer getLevel() { return level; }
    public Integer getTimeoutMinutes() { return timeoutMinutes; }
    public String getTargetType() { return targetType; }
    public String getTargetValue() { return targetValue; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
    public OffsetDateTime getUpdatedAt() { return updatedAt; }

    public void setTimeoutMinutes(Integer timeoutMinutes) { this.timeoutMinutes = timeoutMinutes; }
    public void setTargetType(String targetType) { this.targetType = targetType; }
    public void setTargetValue(String targetValue) { this.targetValue = targetValue; }
}
