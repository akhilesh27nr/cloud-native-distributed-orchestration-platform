package com.platform.controlplane.domain;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "worker_utilization_history", indexes = {
    @Index(name = "idx_wuh_worker_id", columnList = "worker_id"),
    @Index(name = "idx_wuh_recorded_at", columnList = "recorded_at")
})
public class WorkerUtilizationHistory {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "worker_id", nullable = false)
    private UUID workerId;

    @Column(name = "worker_state", nullable = false, length = 50)
    private String workerState;

    @Column(name = "max_concurrency", nullable = false)
    private int maxConcurrency;

    @Column(name = "active_execution_count", nullable = false)
    private int activeExecutionCount;

    @Column(name = "available_capacity", nullable = false)
    private int availableCapacity;

    @Column(name = "recorded_at", nullable = false)
    private OffsetDateTime recordedAt;

    public WorkerUtilizationHistory() {}

    public WorkerUtilizationHistory(UUID workerId, String workerState, int maxConcurrency, int activeExecutionCount, int availableCapacity, OffsetDateTime recordedAt) {
        this.workerId = workerId;
        this.workerState = workerState;
        this.maxConcurrency = maxConcurrency;
        this.activeExecutionCount = activeExecutionCount;
        this.availableCapacity = availableCapacity;
        this.recordedAt = recordedAt;
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public UUID getWorkerId() { return workerId; }
    public void setWorkerId(UUID workerId) { this.workerId = workerId; }
    public String getWorkerState() { return workerState; }
    public void setWorkerState(String workerState) { this.workerState = workerState; }
    public int getMaxConcurrency() { return maxConcurrency; }
    public void setMaxConcurrency(int maxConcurrency) { this.maxConcurrency = maxConcurrency; }
    public int getActiveExecutionCount() { return activeExecutionCount; }
    public void setActiveExecutionCount(int activeExecutionCount) { this.activeExecutionCount = activeExecutionCount; }
    public int getAvailableCapacity() { return availableCapacity; }
    public void setAvailableCapacity(int availableCapacity) { this.availableCapacity = availableCapacity; }
    public OffsetDateTime getRecordedAt() { return recordedAt; }
    public void setRecordedAt(OffsetDateTime recordedAt) { this.recordedAt = recordedAt; }
}
