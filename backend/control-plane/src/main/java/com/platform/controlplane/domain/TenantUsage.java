package com.platform.controlplane.domain;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "tenant_usage")
@IdClass(TenantUsageId.class)
public class TenantUsage {

    @Id
    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    @Id
    @Column(name = "usage_window", nullable = false, length = 50)
    private String usageWindow;

    @Column(name = "submissions", nullable = false)
    private long submissions = 0;

    @Column(name = "queued_high_watermark", nullable = false)
    private int queuedHighWatermark = 0;

    @Column(name = "running_high_watermark", nullable = false)
    private int runningHighWatermark = 0;

    @Column(name = "artifact_bytes", nullable = false)
    private long artifactBytes = 0;

    @Column(name = "log_bytes", nullable = false)
    private long logBytes = 0;

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt = OffsetDateTime.now();

    public TenantUsage() {
    }

    public TenantUsage(UUID tenantId, String usageWindow) {
        this.tenantId = tenantId;
        this.usageWindow = usageWindow;
    }

    // Getters and Setters
    public UUID getTenantId() { return tenantId; }
    public void setTenantId(UUID tenantId) { this.tenantId = tenantId; }
    public String getUsageWindow() { return usageWindow; }
    public void setUsageWindow(String usageWindow) { this.usageWindow = usageWindow; }
    public long getSubmissions() { return submissions; }
    public void setSubmissions(long submissions) { this.submissions = submissions; }
    public int getQueuedHighWatermark() { return queuedHighWatermark; }
    public void setQueuedHighWatermark(int queuedHighWatermark) { this.queuedHighWatermark = queuedHighWatermark; }
    public int getRunningHighWatermark() { return runningHighWatermark; }
    public void setRunningHighWatermark(int runningHighWatermark) { this.runningHighWatermark = runningHighWatermark; }
    public long getArtifactBytes() { return artifactBytes; }
    public void setArtifactBytes(long artifactBytes) { this.artifactBytes = artifactBytes; }
    public long getLogBytes() { return logBytes; }
    public void setLogBytes(long logBytes) { this.logBytes = logBytes; }
    public OffsetDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(OffsetDateTime updatedAt) { this.updatedAt = updatedAt; }
}
