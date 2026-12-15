package com.platform.controlplane.repository;

import com.platform.controlplane.domain.TaskExecution;
import com.platform.controlplane.domain.TaskExecution.TaskStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface TaskExecutionRepository extends JpaRepository<TaskExecution, UUID> {
    Optional<TaskExecution> findByIdempotencyKey(String idempotencyKey);
    Page<TaskExecution> findByNamespaceId(UUID namespaceId, Pageable pageable);
    Page<TaskExecution> findByTenantId(UUID tenantId, Pageable pageable);
    long countByStatus(TaskExecution.TaskStatus status);
    
    List<TaskExecution> findByStatusInAndLeaseExpiresAtBefore(List<TaskStatus> statuses, OffsetDateTime leaseTime);
    List<TaskExecution> findByWorkflowExecutionId(UUID workflowExecutionId);
    List<TaskExecution> findByWorkflowExecutionIdOrderByQueuedAtAsc(UUID workflowExecutionId);
    
    @Query("SELECT COUNT(t) FROM TaskExecution t WHERE t.taskVersion.taskDefinition.id = :taskDefinitionId AND t.status = :status")
    long countByTaskDefinitionIdAndStatus(UUID taskDefinitionId, TaskStatus status);
    long countByTenantIdAndStatus(UUID tenantId, TaskStatus status);
    Optional<TaskExecution> findByIdAndTenantId(UUID id, UUID tenantId);
}
