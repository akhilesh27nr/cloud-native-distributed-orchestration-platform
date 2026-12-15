package com.platform.controlplane.domain;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "platform_config_history")
public class PlatformConfigHistory {

    @Id
    private UUID id = UUID.randomUUID();

    @Column(name = "config_key", nullable = false, length = 200)
    private String configKey;

    @Column(name = "previous_value", columnDefinition = "TEXT")
    private String previousValue;

    @Column(name = "new_value", columnDefinition = "TEXT", nullable = false)
    private String newValue;

    @Column(name = "changed_by", length = 100)
    private String changedBy;

    @Column(name = "reason", columnDefinition = "TEXT")
    private String reason;

    @Column(name = "tenant_id")
    private String tenantId;

    @Column(name = "changed_at", nullable = false)
    private OffsetDateTime changedAt = OffsetDateTime.now();

    public PlatformConfigHistory() {}

    public PlatformConfigHistory(String configKey, String previousValue, String newValue, String changedBy, String reason, String tenantId) {
        this.configKey = configKey;
        this.previousValue = previousValue;
        this.newValue = newValue;
        this.changedBy = changedBy;
        this.reason = reason;
        this.tenantId = tenantId;
    }

    // Getters
    public UUID getId() { return id; }
    public String getConfigKey() { return configKey; }
    public String getPreviousValue() { return previousValue; }
    public String getNewValue() { return newValue; }
    public String getChangedBy() { return changedBy; }
    public String getReason() { return reason; }
    public String getTenantId() { return tenantId; }
    public OffsetDateTime getChangedAt() { return changedAt; }

    // Setters
    public void setId(UUID id) { this.id = id; }
    public void setConfigKey(String configKey) { this.configKey = configKey; }
    public void setPreviousValue(String previousValue) { this.previousValue = previousValue; }
    public void setNewValue(String newValue) { this.newValue = newValue; }
    public void setChangedBy(String changedBy) { this.changedBy = changedBy; }
    public void setReason(String reason) { this.reason = reason; }
    public void setTenantId(String tenantId) { this.tenantId = tenantId; }
    public void setChangedAt(OffsetDateTime changedAt) { this.changedAt = changedAt; }
}
