package com.platform.controlplane.domain;

import java.io.Serializable;
import java.util.Objects;
import java.util.UUID;

public class TenantUsageId implements Serializable {
    private UUID tenantId;
    private String usageWindow;

    public TenantUsageId() {}

    public TenantUsageId(UUID tenantId, String usageWindow) {
        this.tenantId = tenantId;
        this.usageWindow = usageWindow;
    }

    public UUID getTenantId() { return tenantId; }
    public void setTenantId(UUID tenantId) { this.tenantId = tenantId; }
    public String getUsageWindow() { return usageWindow; }
    public void setUsageWindow(String usageWindow) { this.usageWindow = usageWindow; }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (o == null || getClass() != o.getClass()) return false;
        TenantUsageId that = (TenantUsageId) o;
        return Objects.equals(tenantId, that.tenantId) && Objects.equals(usageWindow, that.usageWindow);
    }

    @Override
    public int hashCode() {
        return Objects.hash(tenantId, usageWindow);
    }
}
