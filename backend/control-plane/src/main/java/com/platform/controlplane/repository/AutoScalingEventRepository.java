package com.platform.controlplane.repository;

import com.platform.controlplane.domain.AutoScalingEvent;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.UUID;

@Repository
public interface AutoScalingEventRepository extends JpaRepository<AutoScalingEvent, UUID> {
    Page<AutoScalingEvent> findAllByOrderByCreatedAtDesc(Pageable pageable);
}
