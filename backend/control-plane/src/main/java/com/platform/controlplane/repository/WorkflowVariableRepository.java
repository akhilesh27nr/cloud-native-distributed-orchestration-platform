package com.platform.controlplane.repository;

import com.platform.controlplane.domain.WorkflowVariable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface WorkflowVariableRepository extends JpaRepository<WorkflowVariable, UUID> {
    List<WorkflowVariable> findByWorkflowExecutionId(UUID workflowExecutionId);
    Optional<WorkflowVariable> findByWorkflowExecutionIdAndVariableKey(UUID workflowExecutionId, String variableKey);
}
