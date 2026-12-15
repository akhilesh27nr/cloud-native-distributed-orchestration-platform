package com.platform.controlplane.domain;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "data_exports")
public class DataExport {

    @Id
    private UUID id = UUID.randomUUID();

    @Column(name = "tenant_id")
    private UUID tenantId;

    @Column(name = "namespace_id")
    private UUID namespaceId;

    @Column(name = "requester_subject", nullable = false)
    private String requesterSubject;

    @Column(name = "resource_type", nullable = false)
    private String resourceType;

    @Column(name = "filters", columnDefinition = "TEXT")
    private String filters;

    @Column(name = "date_range_start")
    private OffsetDateTime dateRangeStart;

    @Column(name = "date_range_end")
    private OffsetDateTime dateRangeEnd;

    @Column(name = "status", nullable = false)
    private String status = "REQUESTED"; // REQUESTED, APPROVED, PROCESSING, COMPLETED, FAILED, EXPIRED

    @Column(name = "file_url")
    private String fileUrl;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt = OffsetDateTime.now();

    @Column(name = "expires_at")
    private OffsetDateTime expiresAt;

    // Getters and Setters
    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public UUID getTenantId() { return tenantId; }
    public void setTenantId(UUID tenantId) { this.tenantId = tenantId; }
    public UUID getNamespaceId() { return namespaceId; }
    public void setNamespaceId(UUID namespaceId) { this.namespaceId = namespaceId; }
    public String getRequesterSubject() { return requesterSubject; }
    public void setRequesterSubject(String requesterSubject) { this.requesterSubject = requesterSubject; }
    public String getResourceType() { return resourceType; }
    public void setResourceType(String resourceType) { this.resourceType = resourceType; }
    public String getFilters() { return filters; }
    public void setFilters(String filters) { this.filters = filters; }
    public OffsetDateTime getDateRangeStart() { return dateRangeStart; }
    public void setDateRangeStart(OffsetDateTime dateRangeStart) { this.dateRangeStart = dateRangeStart; }
    public OffsetDateTime getDateRangeEnd() { return dateRangeEnd; }
    public void setDateRangeEnd(OffsetDateTime dateRangeEnd) { this.dateRangeEnd = dateRangeEnd; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getFileUrl() { return fileUrl; }
    public void setFileUrl(String fileUrl) { this.fileUrl = fileUrl; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(OffsetDateTime createdAt) { this.createdAt = createdAt; }
    public OffsetDateTime getExpiresAt() { return expiresAt; }
    public void setExpiresAt(OffsetDateTime expiresAt) { this.expiresAt = expiresAt; }
}
