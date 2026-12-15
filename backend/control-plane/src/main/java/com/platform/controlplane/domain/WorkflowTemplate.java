package com.platform.controlplane.domain;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "workflow_templates")
public class WorkflowTemplate {

    @Id
    private UUID id = UUID.randomUUID();

    @Column(name = "name", nullable = false, length = 200)
    private String name;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @Column(name = "category", length = 100)
    private String category;

    @Column(name = "tags", columnDefinition = "TEXT")
    private String tags; // JSON array of tags

    @Column(name = "version", nullable = false, length = 20)
    private String templateVersion = "1.0.0";

    @Column(name = "definition_json", columnDefinition = "TEXT", nullable = false)
    private String definitionJson; // full workflow definition as JSON

    @Column(name = "published", nullable = false)
    private boolean published = false;

    @Column(name = "use_count", nullable = false)
    private int useCount = 0;

    @Column(name = "created_by", length = 100)
    private String createdBy;

    @Column(name = "tenant_id")
    private UUID tenantId;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt = OffsetDateTime.now();

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt = OffsetDateTime.now();

    public WorkflowTemplate() {}

    // Getters & Setters
    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getDescription() { return description; }
    public void setDescription(String d) { this.description = d; }
    public String getCategory() { return category; }
    public void setCategory(String c) { this.category = c; }
    public String getTags() { return tags; }
    public void setTags(String t) { this.tags = t; }
    public String getTemplateVersion() { return templateVersion; }
    public void setTemplateVersion(String v) { this.templateVersion = v; }
    public String getDefinitionJson() { return definitionJson; }
    public void setDefinitionJson(String j) { this.definitionJson = j; }
    public boolean isPublished() { return published; }
    public void setPublished(boolean p) { this.published = p; }
    public int getUseCount() { return useCount; }
    public void setUseCount(int c) { this.useCount = c; }
    public String getCreatedBy() { return createdBy; }
    public void setCreatedBy(String b) { this.createdBy = b; }
    public UUID getTenantId() { return tenantId; }
    public void setTenantId(UUID t) { this.tenantId = t; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(OffsetDateTime t) { this.createdAt = t; }
    public OffsetDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(OffsetDateTime t) { this.updatedAt = t; }
}
