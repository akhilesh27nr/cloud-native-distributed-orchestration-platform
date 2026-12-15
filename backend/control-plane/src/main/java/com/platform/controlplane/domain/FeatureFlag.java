package com.platform.controlplane.domain;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "feature_flags")
public class FeatureFlag {

    public enum FlagType {
        GLOBAL,
        TENANT_SPECIFIC,
        PERCENTAGE_ROLLOUT,
        SCHEDULED
    }

    @Id
    private UUID id = UUID.randomUUID();

    @Column(name = "flag_key", nullable = false, unique = true, length = 200)
    private String flagKey;

    @Column(name = "name", nullable = false, length = 200)
    private String name;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @Column(name = "enabled", nullable = false)
    private boolean enabled = false;

    @Enumerated(EnumType.STRING)
    @Column(name = "flag_type", nullable = false, length = 50)
    private FlagType flagType = FlagType.GLOBAL;

    @Column(name = "environment", length = 50)
    private String environment = "ALL";

    @Column(name = "tenant_id")
    private UUID tenantId;

    @Column(name = "rollout_percentage", nullable = false)
    private int rolloutPercentage = 100;

    @Column(name = "activation_at")
    private OffsetDateTime activationAt;

    @Column(name = "expiration_at")
    private OffsetDateTime expirationAt;

    @Column(name = "created_by", length = 100)
    private String createdBy;

    @Column(name = "updated_by", length = 100)
    private String updatedBy;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt = OffsetDateTime.now();

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt = OffsetDateTime.now();

    public FeatureFlag() {}

    // Getters
    public UUID getId() { return id; }
    public String getFlagKey() { return flagKey; }
    public String getName() { return name; }
    public String getDescription() { return description; }
    public boolean isEnabled() { return enabled; }
    public FlagType getFlagType() { return flagType; }
    public String getEnvironment() { return environment; }
    public UUID getTenantId() { return tenantId; }
    public int getRolloutPercentage() { return rolloutPercentage; }
    public OffsetDateTime getActivationAt() { return activationAt; }
    public OffsetDateTime getExpirationAt() { return expirationAt; }
    public String getCreatedBy() { return createdBy; }
    public String getUpdatedBy() { return updatedBy; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
    public OffsetDateTime getUpdatedAt() { return updatedAt; }

    // Setters
    public void setId(UUID id) { this.id = id; }
    public void setFlagKey(String flagKey) { this.flagKey = flagKey; }
    public void setName(String name) { this.name = name; }
    public void setDescription(String description) { this.description = description; }
    public void setEnabled(boolean enabled) { this.enabled = enabled; this.updatedAt = OffsetDateTime.now(); }
    public void setFlagType(FlagType flagType) { this.flagType = flagType; }
    public void setEnvironment(String environment) { this.environment = environment; }
    public void setTenantId(UUID tenantId) { this.tenantId = tenantId; }
    public void setRolloutPercentage(int rolloutPercentage) { this.rolloutPercentage = rolloutPercentage; }
    public void setActivationAt(OffsetDateTime activationAt) { this.activationAt = activationAt; }
    public void setExpirationAt(OffsetDateTime expirationAt) { this.expirationAt = expirationAt; }
    public void setCreatedBy(String createdBy) { this.createdBy = createdBy; }
    public void setUpdatedBy(String updatedBy) { this.updatedBy = updatedBy; }
    public void setCreatedAt(OffsetDateTime createdAt) { this.createdAt = createdAt; }
    public void setUpdatedAt(OffsetDateTime updatedAt) { this.updatedAt = updatedAt; }
}
