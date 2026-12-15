package com.platform.controlplane.repository;

import com.platform.controlplane.domain.WorkflowDefinitionVersion;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface WorkflowDefinitionVersionRepository extends JpaRepository<WorkflowDefinitionVersion, UUID> {
    List<WorkflowDefinitionVersion> findByWorkflowDefinitionIdOrderByVersionNumberDesc(UUID workflowDefinitionId);
    Optional<WorkflowDefinitionVersion> findByWorkflowDefinitionIdAndVersionNumber(UUID workflowDefinitionId, int versionNumber);
}
