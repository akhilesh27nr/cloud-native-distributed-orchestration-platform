package com.platform.controlplane.domain;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "platform_upgrades")
public class PlatformUpgrade {

    public enum UpgradeStatus {
        PLANNED, IN_PROGRESS, SUCCEEDED, FAILED, ROLLED_BACK
    }

    @Id
    private UUID id = UUID.randomUUID();

    @Column(name = "from_version", nullable = false, length = 50)
    private String fromVersion;

    @Column(name = "to_version", nullable = false, length = 50)
    private String toVersion;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 50)
    private UpgradeStatus status = UpgradeStatus.PLANNED;

    @Column(name = "environment", length = 100)
    private String environment;

    @Column(name = "migration_status", columnDefinition = "TEXT")
    private String migrationStatus;

    @Column(name = "rollback_version", length = 50)
    private String rollbackVersion;

    @Column(name = "started_by", length = 100)
    private String startedBy;

    @Column(name = "release_notes", columnDefinition = "TEXT")
    private String releaseNotes;

    @Column(name = "started_at")
    private OffsetDateTime startedAt;

    @Column(name = "completed_at")
    private OffsetDateTime completedAt;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt = OffsetDateTime.now();

    public PlatformUpgrade() {}

    // Getters & Setters
    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public String getFromVersion() { return fromVersion; }
    public void setFromVersion(String v) { this.fromVersion = v; }
    public String getToVersion() { return toVersion; }
    public void setToVersion(String v) { this.toVersion = v; }
    public UpgradeStatus getStatus() { return status; }
    public void setStatus(UpgradeStatus s) { this.status = s; }
    public String getEnvironment() { return environment; }
    public void setEnvironment(String e) { this.environment = e; }
    public String getMigrationStatus() { return migrationStatus; }
    public void setMigrationStatus(String m) { this.migrationStatus = m; }
    public String getRollbackVersion() { return rollbackVersion; }
    public void setRollbackVersion(String v) { this.rollbackVersion = v; }
    public String getStartedBy() { return startedBy; }
    public void setStartedBy(String b) { this.startedBy = b; }
    public String getReleaseNotes() { return releaseNotes; }
    public void setReleaseNotes(String n) { this.releaseNotes = n; }
    public OffsetDateTime getStartedAt() { return startedAt; }
    public void setStartedAt(OffsetDateTime t) { this.startedAt = t; }
    public OffsetDateTime getCompletedAt() { return completedAt; }
    public void setCompletedAt(OffsetDateTime t) { this.completedAt = t; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(OffsetDateTime t) { this.createdAt = t; }
}
