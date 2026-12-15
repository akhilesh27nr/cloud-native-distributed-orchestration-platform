package com.platform.controlplane.domain;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "operator_search_history")
public class OperatorSearchHistory {
    
    @Id
    private UUID id = UUID.randomUUID();

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    @Column(name = "namespace_id")
    private UUID namespaceId;

    @Column(name = "operator_id", nullable = false)
    private String operatorId;

    @Column(name = "search_query", nullable = false, columnDefinition = "TEXT")
    private String searchQuery;

    @Column(name = "resource_type", length = 100)
    private String resourceType;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt = OffsetDateTime.now();

    public OperatorSearchHistory() {}

    public OperatorSearchHistory(UUID tenantId, String operatorId, String searchQuery, String resourceType) {
        this.tenantId = tenantId;
        this.operatorId = operatorId;
        this.searchQuery = searchQuery;
        this.resourceType = resourceType;
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public UUID getTenantId() { return tenantId; }
    public void setTenantId(UUID tenantId) { this.tenantId = tenantId; }
    public UUID getNamespaceId() { return namespaceId; }
    public void setNamespaceId(UUID namespaceId) { this.namespaceId = namespaceId; }
    public String getOperatorId() { return operatorId; }
    public void setOperatorId(String operatorId) { this.operatorId = operatorId; }
    public String getSearchQuery() { return searchQuery; }
    public void setSearchQuery(String searchQuery) { this.searchQuery = searchQuery; }
    public String getResourceType() { return resourceType; }
    public void setResourceType(String resourceType) { this.resourceType = resourceType; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(OffsetDateTime createdAt) { this.createdAt = createdAt; }
}
