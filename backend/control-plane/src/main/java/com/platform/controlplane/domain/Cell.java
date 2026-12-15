package com.platform.controlplane.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "cells")
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Cell {

    @Id
    @Builder.Default
    private UUID id = UUID.randomUUID();

    @Column(name = "cell_id", unique = true, nullable = false)
    private String cellId;

    @Column(name = "cell_url", nullable = false)
    private String cellUrl;

    @Column(name = "region", nullable = false)
    private String region;

    @Column(name = "status", nullable = false)
    private String status;

    @Column(name = "tenant_count", nullable = false)
    @Builder.Default
    private Integer tenantCount = 0;

    @Column(name = "registered_at", nullable = false)
    @Builder.Default
    private OffsetDateTime registeredAt = OffsetDateTime.now();

    @Column(name = "last_heartbeat_at", nullable = false)
    @Builder.Default
    private OffsetDateTime lastHeartbeatAt = OffsetDateTime.now();

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public String getCellId() { return cellId; }
    public void setCellId(String cellId) { this.cellId = cellId; }
    public String getCellUrl() { return cellUrl; }
    public void setCellUrl(String cellUrl) { this.cellUrl = cellUrl; }
    public String getRegion() { return region; }
    public void setRegion(String region) { this.region = region; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public Integer getTenantCount() { return tenantCount; }
    public void setTenantCount(Integer tenantCount) { this.tenantCount = tenantCount; }
    public OffsetDateTime getRegisteredAt() { return registeredAt; }
    public void setRegisteredAt(OffsetDateTime registeredAt) { this.registeredAt = registeredAt; }
    public OffsetDateTime getLastHeartbeatAt() { return lastHeartbeatAt; }
    public void setLastHeartbeatAt(OffsetDateTime lastHeartbeatAt) { this.lastHeartbeatAt = lastHeartbeatAt; }
}
