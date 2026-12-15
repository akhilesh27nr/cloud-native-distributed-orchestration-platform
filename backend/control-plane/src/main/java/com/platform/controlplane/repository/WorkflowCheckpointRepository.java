package com.platform.controlplane.repository;

import com.platform.controlplane.domain.WorkflowCheckpoint;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface WorkflowCheckpointRepository extends JpaRepository<WorkflowCheckpoint, UUID> {
    List<WorkflowCheckpoint> findByWorkflowExecutionIdOrderByCreatedAtDesc(UUID workflowExecutionId);
}
