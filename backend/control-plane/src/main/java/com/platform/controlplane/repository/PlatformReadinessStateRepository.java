package com.platform.controlplane.repository;

import com.platform.controlplane.domain.PlatformReadinessState;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface PlatformReadinessStateRepository extends JpaRepository<PlatformReadinessState, UUID> {
    Optional<PlatformReadinessState> findTopByOrderByEvaluatedAtDesc();
    Page<PlatformReadinessState> findAllByOrderByEvaluatedAtDesc(Pageable pageable);
}
