package com.platform.controlplane.domain;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "alert_rules")
public class AlertRule {

    @Id
    private UUID id = UUID.randomUUID();

    @Column(name = "tenant_id", nullable = false)
    private String tenantId;

    @Column(nullable = false)
    private String name;

    @Column(name = "metric_type", nullable = false)
    private String metricType;

    @Column(nullable = false)
    private Double threshold;

    @Column(name = "window_seconds", nullable = false)
    private Integer windowSeconds;

    @Column(name = "cooldown_minutes", nullable = false)
    private Integer cooldownMinutes;

    @Column(nullable = false)
    private String severity;

    @Column(nullable = false)
    private Boolean enabled = true;

    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt = OffsetDateTime.now();

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt = OffsetDateTime.now();

    @PreUpdate
    public void preUpdate() {
        this.updatedAt = OffsetDateTime.now();
    }

    protected AlertRule() {}

    public AlertRule(String tenantId, String name, String metricType, Double threshold, 
                     Integer windowSeconds, Integer cooldownMinutes, String severity) {
        this.tenantId = tenantId;
        this.name = name;
        this.metricType = metricType;
        this.threshold = threshold;
        this.windowSeconds = windowSeconds;
        this.cooldownMinutes = cooldownMinutes;
        this.severity = severity;
    }

    public UUID getId() { return id; }
    public String getTenantId() { return tenantId; }
    public String getName() { return name; }
    public String getMetricType() { return metricType; }
    public Double getThreshold() { return threshold; }
    public Integer getWindowSeconds() { return windowSeconds; }
    public Integer getCooldownMinutes() { return cooldownMinutes; }
    public String getSeverity() { return severity; }
    public Boolean getEnabled() { return enabled; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
    public OffsetDateTime getUpdatedAt() { return updatedAt; }

    public void setEnabled(Boolean enabled) { this.enabled = enabled; }
    public void setThreshold(Double threshold) { this.threshold = threshold; }
    public void setWindowSeconds(Integer windowSeconds) { this.windowSeconds = windowSeconds; }
    public void setCooldownMinutes(Integer cooldownMinutes) { this.cooldownMinutes = cooldownMinutes; }
}
