package com.platform.controlplane.domain;

import jakarta.persistence.*;
import java.util.UUID;
import java.time.OffsetDateTime;

@Entity
@Table(name = "platform_config")
public class PlatformConfig {

    @Id
    private UUID id = UUID.randomUUID();

    @Column(name = "config_key", nullable = false, unique = true)
    private String configKey;

    @Column(name = "config_value", nullable = false)
    private String configValue;

    @Column(name = "description")
    private String description;

    @Column(name = "tenant_id", nullable = false)
    private String tenantId;

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt = OffsetDateTime.now();

    @Column(name = "updated_by")
    private String updatedBy;

    protected PlatformConfig() {}

    public PlatformConfig(String configKey, String configValue, String description, String tenantId, String updatedBy) {
        this.configKey = configKey;
        this.configValue = configValue;
        this.description = description;
        this.tenantId = tenantId;
        this.updatedBy = updatedBy;
    }

    public UUID getId() { return id; }
    public String getConfigKey() { return configKey; }
    public String getConfigValue() { return configValue; }
    public String getDescription() { return description; }
    public String getTenantId() { return tenantId; }
    public OffsetDateTime getUpdatedAt() { return updatedAt; }
    public String getUpdatedBy() { return updatedBy; }

    public void setConfigValue(String configValue) { this.configValue = configValue; this.updatedAt = OffsetDateTime.now(); }
    public void setUpdatedBy(String updatedBy) { this.updatedBy = updatedBy; }
}
