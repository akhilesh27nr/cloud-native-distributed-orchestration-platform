package com.platform.controlplane.repository;

import com.platform.controlplane.domain.ExecutionStateHistory;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface ExecutionStateHistoryRepository extends JpaRepository<ExecutionStateHistory, UUID> {
    List<ExecutionStateHistory> findByExecutionTypeAndExecutionIdOrderByEventTimestampAsc(String executionType, UUID executionId);
}
