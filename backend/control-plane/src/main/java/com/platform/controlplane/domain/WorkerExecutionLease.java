package com.platform.controlplane.domain;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "worker_execution_leases")
public class WorkerExecutionLease {

    @Id
    @Column(name = "task_execution_id")
    private UUID taskExecutionId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "worker_id", nullable = false)
    private Worker worker;

    @Column(name = "lease_token_hash", nullable = false)
    private String leaseTokenHash;

    @Column(name = "acquired_at", nullable = false)
    private OffsetDateTime acquiredAt = OffsetDateTime.now();

    @Column(name = "renewed_at", nullable = false)
    private OffsetDateTime renewedAt = OffsetDateTime.now();

    @Column(name = "expires_at", nullable = false)
    private OffsetDateTime expiresAt;

    @Version
    @Column(name = "version", nullable = false)
    private Long version = 0L;

    public WorkerExecutionLease() {}

    public WorkerExecutionLease(UUID taskExecutionId, Worker worker, String leaseTokenHash, int durationSeconds) {
        this.taskExecutionId = taskExecutionId;
        this.worker = worker;
        this.leaseTokenHash = leaseTokenHash;
        this.expiresAt = OffsetDateTime.now().plusSeconds(durationSeconds);
    }

    // Getters and Setters
    public UUID getTaskExecutionId() {
        return taskExecutionId;
    }

    public void setTaskExecutionId(UUID taskExecutionId) {
        this.taskExecutionId = taskExecutionId;
    }

    public Worker getWorker() {
        return worker;
    }

    public void setWorker(Worker worker) {
        this.worker = worker;
    }

    public String getLeaseTokenHash() {
        return leaseTokenHash;
    }

    public void setLeaseTokenHash(String leaseTokenHash) {
        this.leaseTokenHash = leaseTokenHash;
    }

    public OffsetDateTime getAcquiredAt() {
        return acquiredAt;
    }

    public void setAcquiredAt(OffsetDateTime acquiredAt) {
        this.acquiredAt = acquiredAt;
    }

    public OffsetDateTime getRenewedAt() {
        return renewedAt;
    }

    public void setRenewedAt(OffsetDateTime renewedAt) {
        this.renewedAt = renewedAt;
    }

    public OffsetDateTime getExpiresAt() {
        return expiresAt;
    }

    public void setExpiresAt(OffsetDateTime expiresAt) {
        this.expiresAt = expiresAt;
    }

    public Long getVersion() {
        return version;
    }

    public void setVersion(Long version) {
        this.version = version;
    }
}
