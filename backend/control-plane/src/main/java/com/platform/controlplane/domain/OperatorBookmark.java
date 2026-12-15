package com.platform.controlplane.domain;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "operator_bookmarks", uniqueConstraints = {
    @UniqueConstraint(columnNames = {"tenant_id", "operator_id", "resource_type", "resource_id"})
})
public class OperatorBookmark {

    @Id
    private UUID id = UUID.randomUUID();

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    @Column(name = "namespace_id")
    private UUID namespaceId;

    @Column(name = "operator_id", nullable = false)
    private String operatorId;

    @Column(name = "resource_type", nullable = false, length = 100)
    private String resourceType;

    @Column(name = "resource_id", nullable = false, length = 255)
    private String resourceId;

    @Column(name = "title", nullable = false, length = 255)
    private String title;

    @Column(name = "category", length = 100)
    private String category;

    @Column(name = "notes", columnDefinition = "TEXT")
    private String notes;

    @Column(name = "route", length = 512)
    private String route;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt = OffsetDateTime.now();

    @Column(name = "last_updated_at", nullable = false)
    private OffsetDateTime lastUpdatedAt = OffsetDateTime.now();

    public OperatorBookmark() {}

    public OperatorBookmark(UUID tenantId, String operatorId, String resourceType, String resourceId, String title, String route) {
        this.tenantId = tenantId;
        this.operatorId = operatorId;
        this.resourceType = resourceType;
        this.resourceId = resourceId;
        this.title = title;
        this.route = route;
    }

    // Getters and setters
    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public UUID getTenantId() { return tenantId; }
    public void setTenantId(UUID tenantId) { this.tenantId = tenantId; }
    public UUID getNamespaceId() { return namespaceId; }
    public void setNamespaceId(UUID namespaceId) { this.namespaceId = namespaceId; }
    public String getOperatorId() { return operatorId; }
    public void setOperatorId(String operatorId) { this.operatorId = operatorId; }
    public String getResourceType() { return resourceType; }
    public void setResourceType(String resourceType) { this.resourceType = resourceType; }
    public String getResourceId() { return resourceId; }
    public void setResourceId(String resourceId) { this.resourceId = resourceId; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public String getRoute() { return route; }
    public void setRoute(String route) { this.route = route; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(OffsetDateTime createdAt) { this.createdAt = createdAt; }
    public OffsetDateTime getLastUpdatedAt() { return lastUpdatedAt; }
    public void setLastUpdatedAt(OffsetDateTime lastUpdatedAt) { this.lastUpdatedAt = lastUpdatedAt; }
}
