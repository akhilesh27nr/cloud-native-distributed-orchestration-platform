package com.platform.controlplane.domain;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "workers")
public class Worker {

    public enum WorkerStatus {
        IDLE,
        ACTIVE,
        ONLINE,
        FULL,
        DRAINING,
        OFFLINE,
        LOST
    }

    @Id
    private UUID id;

    @Column(name = "worker_key", unique = true, nullable = false, length = 100)
    private String workerKey;

    @Column(name = "instance_name", nullable = false)
    private String instanceName;

    @Column(name = "host_name", nullable = false)
    private String hostName;

    @Column(name = "worker_version", nullable = false, length = 50)
    private String workerVersion;

    @Column(name = "supported_task_types", columnDefinition = "TEXT")
    private String supportedTaskTypes; // JSON list

    @Column(name = "capabilities", columnDefinition = "TEXT")
    private String capabilities; // JSON map

    @Column(name = "labels", columnDefinition = "TEXT")
    private String labels; // JSON map

    @Column(name = "max_concurrency", nullable = false)
    private int maxConcurrency = 10;

    @Column(name = "active_execution_count", nullable = false)
    private int activeExecutionCount = 0;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 50)
    private WorkerStatus status = WorkerStatus.IDLE;

    @Column(name = "registered_at", nullable = false)
    private OffsetDateTime registeredAt = OffsetDateTime.now();

    @Column(name = "last_heartbeat_at", nullable = false)
    private OffsetDateTime lastHeartbeatAt = OffsetDateTime.now();

    @Column(name = "shutdown_at")
    private OffsetDateTime shutdownAt;

    @Column(name = "metadata", columnDefinition = "TEXT")
    private String metadata;

    @Version
    @Column(name = "version", nullable = false)
    private Long version = 0L;

    public Worker() {
        this.id = UUID.randomUUID();
    }

    public Worker(String workerKey, String instanceName, String hostName, String workerVersion, int maxConcurrency) {
        this();
        this.workerKey = workerKey;
        this.instanceName = instanceName;
        this.hostName = hostName;
        this.workerVersion = workerVersion;
        this.maxConcurrency = maxConcurrency;
    }

        @Column(name = "tenant_id")
    private UUID tenantId;

    public UUID getTenantId() { return tenantId; }
    public void setTenantId(UUID tenantId) { this.tenantId = tenantId; }

    // Getters and Setters
    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
    }

    public String getWorkerKey() {
        return workerKey;
    }

    public void setWorkerKey(String workerKey) {
        this.workerKey = workerKey;
    }

    public String getInstanceName() {
        return instanceName;
    }

    public void setInstanceName(String instanceName) {
        this.instanceName = instanceName;
    }

    public String getHostName() {
        return hostName;
    }

    public void setHostName(String hostName) {
        this.hostName = hostName;
    }

    public String getWorkerVersion() {
        return workerVersion;
    }

    public void setWorkerVersion(String workerVersion) {
        this.workerVersion = workerVersion;
    }

    public String getSupportedTaskTypes() {
        return supportedTaskTypes;
    }

    public void setSupportedTaskTypes(String supportedTaskTypes) {
        this.supportedTaskTypes = supportedTaskTypes;
    }

    public String getCapabilities() {
        return capabilities;
    }

    public void setCapabilities(String capabilities) {
        this.capabilities = capabilities;
    }

    public String getLabels() {
        return labels;
    }

    public void setLabels(String labels) {
        this.labels = labels;
    }

    public int getMaxConcurrency() {
        return maxConcurrency;
    }

    public void setMaxConcurrency(int maxConcurrency) {
        this.maxConcurrency = maxConcurrency;
    }

    public int getActiveExecutionCount() {
        return activeExecutionCount;
    }

    public void setActiveExecutionCount(int activeExecutionCount) {
        this.activeExecutionCount = activeExecutionCount;
    }

    public WorkerStatus getStatus() {
        return status;
    }

    public void setStatus(WorkerStatus status) {
        this.status = status;
    }

    public OffsetDateTime getRegisteredAt() {
        return registeredAt;
    }

    public void setRegisteredAt(OffsetDateTime registeredAt) {
        this.registeredAt = registeredAt;
    }

    public OffsetDateTime getLastHeartbeatAt() {
        return lastHeartbeatAt;
    }

    public void setLastHeartbeatAt(OffsetDateTime lastHeartbeatAt) {
        this.lastHeartbeatAt = lastHeartbeatAt;
    }

    public OffsetDateTime getShutdownAt() {
        return shutdownAt;
    }

    public void setShutdownAt(OffsetDateTime shutdownAt) {
        this.shutdownAt = shutdownAt;
    }

    public String getMetadata() {
        return metadata;
    }

    public void setMetadata(String metadata) {
        this.metadata = metadata;
    }

    public Long getVersion() {
        return version;
    }

    public void setVersion(Long version) {
        this.version = version;
    }
}
