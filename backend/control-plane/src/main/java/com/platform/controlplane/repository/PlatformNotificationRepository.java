package com.platform.controlplane.repository;

import com.platform.controlplane.domain.PlatformNotification;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface PlatformNotificationRepository extends JpaRepository<PlatformNotification, UUID> {
    
    // Legacy support or operator view
    Page<PlatformNotification> findByTenantId(String tenantId, Pageable pageable);
    
    Page<PlatformNotification> findByTenantIdAndUserId(String tenantId, String userId, Pageable pageable);
    
    // For dashboards
    Page<PlatformNotification> findByTenantIdAndStatus(String tenantId, String status, Pageable pageable);

    long countByTenantIdAndReadFalse(String tenantId);
    
    long countByTenantIdAndUserIdAndReadFalse(String tenantId, String userId);
    
    // Idempotency check
    Optional<PlatformNotification> findByEventIdAndUserId(String eventId, String userId);

    @Query("SELECT n.status, COUNT(n) FROM PlatformNotification n WHERE n.tenantId = :tenantId GROUP BY n.status")
    List<Object[]> countByStatus(String tenantId);
}
