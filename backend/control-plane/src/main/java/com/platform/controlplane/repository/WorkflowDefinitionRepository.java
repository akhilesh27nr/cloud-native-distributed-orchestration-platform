package com.platform.controlplane.repository;

import com.platform.controlplane.domain.WorkflowDefinition;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

@Repository
public interface WorkflowDefinitionRepository extends JpaRepository<WorkflowDefinition, UUID> {
    Optional<WorkflowDefinition> findByNamespaceIdAndWorkflowKey(UUID namespaceId, String workflowKey);
    Page<WorkflowDefinition> findByNamespaceId(UUID namespaceId, Pageable pageable);
    Page<WorkflowDefinition> findByNamespaceIdAndArchived(UUID namespaceId, boolean archived, Pageable pageable);
    Optional<WorkflowDefinition> findByIdAndTenantId(UUID id, UUID tenantId);
}
