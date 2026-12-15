package com.platform.controlplane.repository;

import com.platform.controlplane.domain.WorkflowExecution;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

@Repository
public interface WorkflowExecutionRepository extends JpaRepository<WorkflowExecution, UUID> {
    Optional<WorkflowExecution> findByIdempotencyKeyAndTenantId(String idempotencyKey, UUID tenantId);
    Page<WorkflowExecution> findByNamespaceId(UUID namespaceId, Pageable pageable);
    long countByTenantIdAndStatus(UUID tenantId, com.platform.controlplane.domain.WorkflowExecution.WorkflowStatus status);
    Optional<WorkflowExecution> findByIdAndTenantId(UUID id, UUID tenantId);
    java.util.List<WorkflowExecution> findByStatus(com.platform.controlplane.domain.WorkflowExecution.WorkflowStatus status);
}
