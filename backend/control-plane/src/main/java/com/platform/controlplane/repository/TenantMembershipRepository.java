package com.platform.controlplane.repository;

import com.platform.controlplane.domain.TenantMembership;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface TenantMembershipRepository extends JpaRepository<TenantMembership, UUID> {
    Optional<TenantMembership> findByTenantIdAndIdentitySubject(UUID tenantId, String identitySubject);
    List<TenantMembership> findByIdentitySubject(String identitySubject);
}
