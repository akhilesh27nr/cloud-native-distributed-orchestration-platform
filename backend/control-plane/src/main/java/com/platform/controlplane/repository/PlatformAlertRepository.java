package com.platform.controlplane.repository;

import com.platform.controlplane.domain.PlatformAlert;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.UUID;

@Repository
public interface PlatformAlertRepository extends JpaRepository<PlatformAlert, UUID> {
    Page<PlatformAlert> findByTenantId(String tenantId, Pageable pageable);
    Page<PlatformAlert> findByTenantIdAndStatus(String tenantId, PlatformAlert.AlertStatus status, Pageable pageable);
    java.util.List<PlatformAlert> findByTenantIdAndStatus(String tenantId, PlatformAlert.AlertStatus status);
    java.util.List<PlatformAlert> findByStatus(PlatformAlert.AlertStatus status);
}
