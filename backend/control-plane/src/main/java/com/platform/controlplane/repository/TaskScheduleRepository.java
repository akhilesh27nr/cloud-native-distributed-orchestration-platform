package com.platform.controlplane.repository;

import com.platform.controlplane.domain.TaskSchedule;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface TaskScheduleRepository extends JpaRepository<TaskSchedule, UUID> {
    List<TaskSchedule> findByNamespaceId(UUID namespaceId);
    List<TaskSchedule> findByEnabledTrue();
    Optional<TaskSchedule> findByIdAndTenantId(UUID id, UUID tenantId);
}
