package com.platform.controlplane.repository;

import com.platform.controlplane.domain.WorkerUtilizationHistory;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface WorkerUtilizationHistoryRepository extends JpaRepository<WorkerUtilizationHistory, UUID> {
    List<WorkerUtilizationHistory> findByWorkerIdOrderByRecordedAtDesc(UUID workerId);
}
