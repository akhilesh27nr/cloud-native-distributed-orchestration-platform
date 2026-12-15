package com.platform.controlplane.domain;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "auto_scaling_policies")
public class AutoScalingPolicy {

    @Id
    private UUID id = UUID.randomUUID();

    @Column(name = "name", nullable = false, length = 150)
    private String name;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @Column(name = "min_workers", nullable = false)
    private int minWorkers = 1;

    @Column(name = "max_workers", nullable = false)
    private int maxWorkers = 10;

    @Column(name = "scale_out_queue_depth_threshold", nullable = false)
    private int scaleOutQueueDepthThreshold = 100;

    @Column(name = "scale_in_queue_depth_threshold", nullable = false)
    private int scaleInQueueDepthThreshold = 10;

    @Column(name = "scale_out_utilization_threshold", nullable = false)
    private int scaleOutUtilizationThreshold = 80;

    @Column(name = "scale_in_utilization_threshold", nullable = false)
    private int scaleInUtilizationThreshold = 20;

    @Column(name = "cooldown_seconds", nullable = false)
    private int cooldownSeconds = 120;

    @Column(name = "enabled", nullable = false)
    private boolean enabled = true;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt = OffsetDateTime.now();

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt = OffsetDateTime.now();

    public AutoScalingPolicy() {}

    // Getters & Setters
    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public int getMinWorkers() { return minWorkers; }
    public void setMinWorkers(int minWorkers) { this.minWorkers = minWorkers; }
    public int getMaxWorkers() { return maxWorkers; }
    public void setMaxWorkers(int maxWorkers) { this.maxWorkers = maxWorkers; }
    public int getScaleOutQueueDepthThreshold() { return scaleOutQueueDepthThreshold; }
    public void setScaleOutQueueDepthThreshold(int t) { this.scaleOutQueueDepthThreshold = t; }
    public int getScaleInQueueDepthThreshold() { return scaleInQueueDepthThreshold; }
    public void setScaleInQueueDepthThreshold(int t) { this.scaleInQueueDepthThreshold = t; }
    public int getScaleOutUtilizationThreshold() { return scaleOutUtilizationThreshold; }
    public void setScaleOutUtilizationThreshold(int t) { this.scaleOutUtilizationThreshold = t; }
    public int getScaleInUtilizationThreshold() { return scaleInUtilizationThreshold; }
    public void setScaleInUtilizationThreshold(int t) { this.scaleInUtilizationThreshold = t; }
    public int getCooldownSeconds() { return cooldownSeconds; }
    public void setCooldownSeconds(int s) { this.cooldownSeconds = s; }
    public boolean isEnabled() { return enabled; }
    public void setEnabled(boolean enabled) { this.enabled = enabled; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(OffsetDateTime t) { this.createdAt = t; }
    public OffsetDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(OffsetDateTime t) { this.updatedAt = t; this.updatedAt = OffsetDateTime.now(); }
}
