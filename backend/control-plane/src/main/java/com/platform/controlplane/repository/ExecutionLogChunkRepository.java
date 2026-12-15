package com.platform.controlplane.repository;

import com.platform.controlplane.domain.ExecutionLogChunk;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface ExecutionLogChunkRepository extends JpaRepository<ExecutionLogChunk, UUID> {
    List<ExecutionLogChunk> findByTaskExecutionIdOrderBySequenceNumberAsc(UUID taskExecutionId);
}
