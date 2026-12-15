package com.platform.controlplane.repository;

import com.platform.controlplane.domain.Namespace;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface NamespaceRepository extends JpaRepository<Namespace, UUID> {
    Optional<Namespace> findByKey(String key);
    Optional<Namespace> findByIdAndTenantId(UUID id, UUID tenantId);
    List<Namespace> findByTenantId(UUID tenantId);
    Page<Namespace> findByTenantId(UUID tenantId, Pageable pageable);
}
