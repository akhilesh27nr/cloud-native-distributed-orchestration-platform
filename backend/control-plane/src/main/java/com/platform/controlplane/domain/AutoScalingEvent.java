package com.platform.controlplane.domain;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "auto_scaling_events")
public class AutoScalingEvent {

    public enum ScalingAction { SCALE_OUT, SCALE_IN, NO_ACTION, COOLDOWN }

    @Id
    private UUID id = UUID.randomUUID();

    @Column(name = "action", nullable = false, length = 50)
    @Enumerated(EnumType.STRING)
    private ScalingAction action;

    @Column(name = "trigger_reason", columnDefinition = "TEXT")
    private String triggerReason;

    @Column(name = "workers_before", nullable = false)
    private int workersBefore;

    @Column(name = "workers_after", nullable = false)
    private int workersAfter;

    @Column(name = "queue_depth_at_event", nullable = false)
    private long queueDepthAtEvent;

    @Column(name = "utilization_percent_at_event", nullable = false)
    private double utilizationPercentAtEvent;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt = OffsetDateTime.now();

    public AutoScalingEvent() {}

    public AutoScalingEvent(ScalingAction action, String reason, int before, int after, long queueDepth, double utilization) {
        this.action = action;
        this.triggerReason = reason;
        this.workersBefore = before;
        this.workersAfter = after;
        this.queueDepthAtEvent = queueDepth;
        this.utilizationPercentAtEvent = utilization;
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public ScalingAction getAction() { return action; }
    public void setAction(ScalingAction action) { this.action = action; }
    public String getTriggerReason() { return triggerReason; }
    public void setTriggerReason(String r) { this.triggerReason = r; }
    public int getWorkersBefore() { return workersBefore; }
    public void setWorkersBefore(int n) { this.workersBefore = n; }
    public int getWorkersAfter() { return workersAfter; }
    public void setWorkersAfter(int n) { this.workersAfter = n; }
    public long getQueueDepthAtEvent() { return queueDepthAtEvent; }
    public void setQueueDepthAtEvent(long n) { this.queueDepthAtEvent = n; }
    public double getUtilizationPercentAtEvent() { return utilizationPercentAtEvent; }
    public void setUtilizationPercentAtEvent(double n) { this.utilizationPercentAtEvent = n; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(OffsetDateTime t) { this.createdAt = t; }
}
