package com.platform.controlplane.repository;

import com.platform.controlplane.domain.NotificationPreference;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface NotificationPreferenceRepository extends JpaRepository<NotificationPreference, UUID> {
    
    List<NotificationPreference> findByUserIdAndTenantId(String userId, String tenantId);
    
    Optional<NotificationPreference> findByUserIdAndTenantIdAndNotificationType(String userId, String tenantId, String notificationType);

}
