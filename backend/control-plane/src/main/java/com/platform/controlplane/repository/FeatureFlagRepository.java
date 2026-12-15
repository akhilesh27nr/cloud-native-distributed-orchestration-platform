package com.platform.controlplane.repository;

import com.platform.controlplane.domain.FeatureFlag;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface FeatureFlagRepository extends JpaRepository<FeatureFlag, UUID> {
    Optional<FeatureFlag> findByFlagKey(String flagKey);
    List<FeatureFlag> findByEnabledTrue();
    List<FeatureFlag> findByTenantId(UUID tenantId);
    List<FeatureFlag> findByEnvironment(String environment);
}
