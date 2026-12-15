package com.platform.controlplane.repository;

import com.platform.controlplane.domain.AuditEvent;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.UUID;

import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

@Repository
public interface AuditEventRepository extends JpaRepository<AuditEvent, UUID>, JpaSpecificationExecutor<AuditEvent> {
    Page<AuditEvent> findByTenantId(UUID tenantId, Pageable pageable);
    Page<AuditEvent> findByTenantIdAndActorSubject(UUID tenantId, String actorSubject, Pageable pageable);
    Page<AuditEvent> findByNamespaceId(UUID namespaceId, Pageable pageable);
    
    // For Resource History
    Page<AuditEvent> findByTenantIdAndEntityTypeAndEntityIdOrderByCreatedAtDesc(UUID tenantId, String entityType, UUID entityId, Pageable pageable);
}
