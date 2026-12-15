package com.platform.controlplane.repository;

import com.platform.controlplane.domain.Worker;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface WorkerRepository extends JpaRepository<Worker, UUID> {
    Optional<Worker> findByWorkerKey(String workerKey);
    List<Worker> findByStatusIn(List<Worker.WorkerStatus> statuses);
    long countByStatus(Worker.WorkerStatus status);
    List<Worker> findByLastHeartbeatAtBefore(OffsetDateTime time);
    Optional<Worker> findByIdAndTenantId(UUID id, UUID tenantId);
}
