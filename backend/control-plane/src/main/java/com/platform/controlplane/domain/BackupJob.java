package com.platform.controlplane.domain;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "backup_jobs")
public class BackupJob {

    @Id
    private UUID id = UUID.randomUUID();

    @Column(name = "job_type", nullable = false)
    private String jobType; // FULL_DATABASE, CONFIG_SNAPSHOT, OBJECT_STORAGE

    @Column(nullable = false)
    private String status; // IN_PROGRESS, COMPLETED, FAILED

    @Column(name = "size_bytes")
    private Long sizeBytes;

    @Column(name = "started_at", nullable = false)
    private OffsetDateTime startedAt = OffsetDateTime.now();

    @Column(name = "completed_at")
    private OffsetDateTime completedAt;

    @Column(name = "storage_location")
    private String storageLocation;

    @Column(name = "tenant_id")
    private String tenantId;

    public BackupJob() {}

    public BackupJob(String jobType, String status, String tenantId) {
        this.jobType = jobType;
        this.status = status;
        this.tenantId = tenantId;
    }

    public UUID getId() { return id; }
    public String getJobType() { return jobType; }
    public String getStatus() { return status; }
    public Long getSizeBytes() { return sizeBytes; }
    public OffsetDateTime getStartedAt() { return startedAt; }
    public OffsetDateTime getCompletedAt() { return completedAt; }
    public String getStorageLocation() { return storageLocation; }
    public String getTenantId() { return tenantId; }

    public void setStatus(String status) { this.status = status; }
    public void setSizeBytes(Long sizeBytes) { this.sizeBytes = sizeBytes; }
    public void setCompletedAt(OffsetDateTime completedAt) { this.completedAt = completedAt; }
    public void setStorageLocation(String storageLocation) { this.storageLocation = storageLocation; }
}
