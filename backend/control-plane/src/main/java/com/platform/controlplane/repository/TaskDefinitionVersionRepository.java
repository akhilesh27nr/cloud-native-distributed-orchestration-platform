package com.platform.controlplane.repository;

import com.platform.controlplane.domain.TaskDefinitionVersion;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface TaskDefinitionVersionRepository extends JpaRepository<TaskDefinitionVersion, UUID> {
    List<TaskDefinitionVersion> findByTaskDefinitionIdOrderByVersionNumberDesc(UUID taskDefinitionId);
    Optional<TaskDefinitionVersion> findByTaskDefinitionIdAndVersionNumber(UUID taskDefinitionId, int versionNumber);
}
