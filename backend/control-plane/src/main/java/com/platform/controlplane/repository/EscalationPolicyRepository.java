package com.platform.controlplane.repository;

import com.platform.controlplane.domain.EscalationPolicy;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface EscalationPolicyRepository extends JpaRepository<EscalationPolicy, UUID> {
    List<EscalationPolicy> findByTenantIdOrderByLevelAsc(String tenantId);
    Optional<EscalationPolicy> findByTenantIdAndLevel(String tenantId, Integer level);
}
