package com.platform.controlplane.domain;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "tenant_quotas")
public class TenantQuota {

    @Id
    @Column(name = "tenant_id")
    private UUID tenantId;

    @Column(name = "requests_per_second", nullable = false)
    private int requestsPerSecond = 10;

    @Column(name = "submission_burst", nullable = false)
    private int submissionBurst = 20;

    @Column(name = "submissions_per_minute", nullable = false)
    private int submissionsPerMinute = 100;

    @Column(name = "max_queued_executions", nullable = false)
    private int maxQueuedExecutions = 1000;

    @Column(name = "max_running_executions", nullable = false)
    private int maxRunningExecutions = 50;

    @Column(name = "max_sse_connections", nullable = false)
    private int maxSseConnections = 5;

    @Column(name = "max_artifact_bytes", nullable = false)
    private long maxArtifactBytes = 104857600L;

    @Column(name = "max_log_bytes_per_execution", nullable = false)
    private long maxLogBytesPerExecution = 10485760L;

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt = OffsetDateTime.now();

    @Version
    @Column(name = "version", nullable = false)
    private Long version = 0L;

    public TenantQuota() {
    }

    public TenantQuota(UUID tenantId) {
        this.tenantId = tenantId;
    }

    // Getters and Setters
    public UUID getTenantId() { return tenantId; }
    public void setTenantId(UUID tenantId) { this.tenantId = tenantId; }
    public int getRequestsPerSecond() { return requestsPerSecond; }
    public void setRequestsPerSecond(int requestsPerSecond) { this.requestsPerSecond = requestsPerSecond; }
    public int getSubmissionBurst() { return submissionBurst; }
    public void setSubmissionBurst(int submissionBurst) { this.submissionBurst = submissionBurst; }
    public int getSubmissionsPerMinute() { return submissionsPerMinute; }
    public void setSubmissionsPerMinute(int submissionsPerMinute) { this.submissionsPerMinute = submissionsPerMinute; }
    public int getMaxQueuedExecutions() { return maxQueuedExecutions; }
    public void setMaxQueuedExecutions(int maxQueuedExecutions) { this.maxQueuedExecutions = maxQueuedExecutions; }
    public int getMaxRunningExecutions() { return maxRunningExecutions; }
    public void setMaxRunningExecutions(int maxRunningExecutions) { this.maxRunningExecutions = maxRunningExecutions; }
    public int getMaxSseConnections() { return maxSseConnections; }
    public void setMaxSseConnections(int maxSseConnections) { this.maxSseConnections = maxSseConnections; }
    public long getMaxArtifactBytes() { return maxArtifactBytes; }
    public void setMaxArtifactBytes(long maxArtifactBytes) { this.maxArtifactBytes = maxArtifactBytes; }
    public long getMaxLogBytesPerExecution() { return maxLogBytesPerExecution; }
    public void setMaxLogBytesPerExecution(long maxLogBytesPerExecution) { this.maxLogBytesPerExecution = maxLogBytesPerExecution; }
    public OffsetDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(OffsetDateTime updatedAt) { this.updatedAt = updatedAt; }
    public Long getVersion() { return version; }
    public void setVersion(Long version) { this.version = version; }
}
