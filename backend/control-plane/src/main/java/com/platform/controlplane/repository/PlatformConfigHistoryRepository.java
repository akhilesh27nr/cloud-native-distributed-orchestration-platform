package com.platform.controlplane.repository;

import com.platform.controlplane.domain.PlatformConfigHistory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface PlatformConfigHistoryRepository extends JpaRepository<PlatformConfigHistory, UUID> {
    List<PlatformConfigHistory> findByConfigKeyOrderByChangedAtDesc(String configKey);
    Page<PlatformConfigHistory> findByTenantIdOrderByChangedAtDesc(String tenantId, Pageable pageable);
    Page<PlatformConfigHistory> findAllByOrderByChangedAtDesc(Pageable pageable);
}
