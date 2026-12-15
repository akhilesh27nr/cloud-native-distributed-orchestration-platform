package com.platform.controlplane.repository;

import com.platform.controlplane.domain.PlatformConfig;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface PlatformConfigRepository extends JpaRepository<PlatformConfig, UUID> {
    List<PlatformConfig> findByTenantId(String tenantId);
    PlatformConfig findByTenantIdAndConfigKey(String tenantId, String configKey);
    java.util.Optional<PlatformConfig> findByConfigKey(String configKey);
}
