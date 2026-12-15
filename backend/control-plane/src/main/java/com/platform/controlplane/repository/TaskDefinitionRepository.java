package com.platform.controlplane.repository;

import com.platform.controlplane.domain.TaskDefinition;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

@Repository
public interface TaskDefinitionRepository extends JpaRepository<TaskDefinition, UUID> {
    Optional<TaskDefinition> findByNamespaceIdAndTaskKey(UUID namespaceId, String taskKey);
    Page<TaskDefinition> findByNamespaceId(UUID namespaceId, Pageable pageable);
    Page<TaskDefinition> findByNamespaceIdAndArchived(UUID namespaceId, boolean archived, Pageable pageable);
    Optional<TaskDefinition> findByIdAndTenantId(UUID id, UUID tenantId);
}
