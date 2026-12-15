package com.platform.controlplane.repository;

import com.platform.controlplane.domain.NamespaceMembership;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface NamespaceMembershipRepository extends JpaRepository<NamespaceMembership, UUID> {
    List<NamespaceMembership> findByNamespaceId(UUID namespaceId);
    Optional<NamespaceMembership> findByNamespaceIdAndIdentitySubject(UUID namespaceId, String identitySubject);
}
