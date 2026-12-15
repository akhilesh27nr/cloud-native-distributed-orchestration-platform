package com.platform.controlplane.repository;

import com.platform.controlplane.domain.WorkflowNodeExecution;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface WorkflowNodeExecutionRepository extends JpaRepository<WorkflowNodeExecution, UUID> {
    List<WorkflowNodeExecution> findByWorkflowExecutionId(UUID workflowExecutionId);
    Optional<WorkflowNodeExecution> findByWorkflowExecutionIdAndWorkflowNodeId(UUID workflowExecutionId, UUID workflowNodeId);
}
