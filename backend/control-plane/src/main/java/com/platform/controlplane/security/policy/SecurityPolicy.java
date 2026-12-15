package com.platform.controlplane.security.policy;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.time.Instant;

@Entity
@Table(name = "security_policies")
@NoArgsConstructor
public class SecurityPolicy {
    @Id
    private String id;
    private String tenantId;
    private String roleName;
    private String resourcePattern;
    private String action; // e.g. READ, WRITE, ADMIN
    private String effect; // ALLOW, DENY
    private Instant createdAt;
    private Instant updatedAt;

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getTenantId() { return tenantId; }
    public void setTenantId(String tenantId) { this.tenantId = tenantId; }
    public String getRoleName() { return roleName; }
    public void setRoleName(String roleName) { this.roleName = roleName; }
    public String getResourcePattern() { return resourcePattern; }
    public void setResourcePattern(String resourcePattern) { this.resourcePattern = resourcePattern; }
    public String getAction() { return action; }
    public void setAction(String action) { this.action = action; }
    public String getEffect() { return effect; }
    public void setEffect(String effect) { this.effect = effect; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
