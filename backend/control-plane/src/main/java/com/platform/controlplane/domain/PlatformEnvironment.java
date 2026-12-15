package com.platform.controlplane.domain;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "platform_environments")
public class PlatformEnvironment {

    public enum EnvironmentType { DEVELOPMENT, TESTING, QA, STAGING, PRODUCTION }
    public enum EnvironmentStatus { HEALTHY, DEGRADED, OFFLINE, MAINTENANCE }

    @Id
    private UUID id = UUID.randomUUID();

    @Column(name = "name", nullable = false, unique = true, length = 100)
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(name = "env_type", nullable = false, length = 50)
    private EnvironmentType envType;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 50)
    private EnvironmentStatus status = EnvironmentStatus.HEALTHY;

    @Column(name = "current_version", length = 50)
    private String currentVersion;

    @Column(name = "region", length = 100)
    private String region;

    @Column(name = "base_url", length = 300)
    private String baseUrl;

    @Column(name = "active_workers", nullable = false)
    private int activeWorkers = 0;

    @Column(name = "active_users", nullable = false)
    private int activeUsers = 0;

    @Column(name = "active_orders", nullable = false)
    private int activeOrders = 0;

    @Column(name = "notes", columnDefinition = "TEXT")
    private String notes;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt = OffsetDateTime.now();

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt = OffsetDateTime.now();

    public PlatformEnvironment() {}

    // Getters & Setters
    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public String getName() { return name; }
    public void setName(String n) { this.name = n; }
    public EnvironmentType getEnvType() { return envType; }
    public void setEnvType(EnvironmentType t) { this.envType = t; }
    public EnvironmentStatus getStatus() { return status; }
    public void setStatus(EnvironmentStatus s) { this.status = s; }
    public String getCurrentVersion() { return currentVersion; }
    public void setCurrentVersion(String v) { this.currentVersion = v; }
    public String getRegion() { return region; }
    public void setRegion(String r) { this.region = r; }
    public String getBaseUrl() { return baseUrl; }
    public void setBaseUrl(String u) { this.baseUrl = u; }
    public int getActiveWorkers() { return activeWorkers; }
    public void setActiveWorkers(int n) { this.activeWorkers = n; }
    public int getActiveUsers() { return activeUsers; }
    public void setActiveUsers(int n) { this.activeUsers = n; }
    public int getActiveOrders() { return activeOrders; }
    public void setActiveOrders(int n) { this.activeOrders = n; }
    public String getNotes() { return notes; }
    public void setNotes(String n) { this.notes = n; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(OffsetDateTime t) { this.createdAt = t; }
    public OffsetDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(OffsetDateTime t) { this.updatedAt = t; }
}
