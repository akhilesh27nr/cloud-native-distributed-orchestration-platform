package com.platform.controlplane.repository;

import com.platform.controlplane.domain.WorkerExecutionLease;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

@Repository
public interface WorkerExecutionLeaseRepository extends JpaRepository<WorkerExecutionLease, UUID> {
    Optional<WorkerExecutionLease> findByTaskExecutionId(UUID taskExecutionId);
    java.util.List<WorkerExecutionLease> findByWorkerId(UUID workerId);
    java.util.List<WorkerExecutionLease> findByExpiresAtBefore(java.time.OffsetDateTime expiresAt);
}
