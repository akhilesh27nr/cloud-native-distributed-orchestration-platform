package com.platform.controlplane.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.platform.controlplane.domain.NotificationPreference;
import com.platform.controlplane.domain.PlatformNotification;
import com.platform.controlplane.repository.NotificationPreferenceRepository;
import com.platform.controlplane.repository.PlatformNotificationRepository;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;
import java.util.UUID;

@Service
public class NotificationService {

    private static final Logger log = LoggerFactory.getLogger(NotificationService.class);
    
    private final PlatformNotificationRepository notificationRepository;
    private final NotificationPreferenceRepository preferenceRepository;
    private final RedisTemplate<String, Object> redisTemplate;
    private final ObjectMapper objectMapper;

    public NotificationService(PlatformNotificationRepository notificationRepository,
                               NotificationPreferenceRepository preferenceRepository,
                               RedisTemplate<String, Object> redisTemplate,
                               ObjectMapper objectMapper) {
        this.notificationRepository = notificationRepository;
        this.preferenceRepository = preferenceRepository;
        this.redisTemplate = redisTemplate;
        this.objectMapper = objectMapper;
    }

    /**
     * Process an incoming notification event. Applies rules, preferences, and idempotency.
     */
    @Transactional
    public void processNotification(String userId, String tenantId, String type, String title, String message, String severity, String eventId, String resourceType, String resourceId) {
        // 1. Idempotency Check
        if (eventId != null && userId != null) {
            Optional<PlatformNotification> existing = notificationRepository.findByEventIdAndUserId(eventId, userId);
            if (existing.isPresent()) {
                log.debug("Notification for event {} and user {} already exists. Skipping.", eventId, userId);
                return;
            }
        }

        // 2. Preference Check
        if (userId != null) {
            Optional<NotificationPreference> pref = preferenceRepository.findByUserIdAndTenantIdAndNotificationType(userId, tenantId, type);
            if (pref.isPresent() && !pref.get().isEnabled()) {
                log.debug("User {} has disabled notifications for type {}. Skipping.", userId, type);
                return;
            }
        }

        // 3. Create Notification
        PlatformNotification notif = new PlatformNotification(userId, tenantId, type, title, message, severity, eventId);
        notif.setRelatedResourceType(resourceType);
        notif.setRelatedResourceId(resourceId);
        notif.setStatus("CREATED");
        
        notif = notificationRepository.save(notif);
        
        // 4. Attempt Delivery
        deliverNotification(notif);
    }

    /**
     * Attempts to deliver a notification via SSE (Redis Pub/Sub)
     */
    public void deliverNotification(PlatformNotification notification) {
        try {
            notification.setStatus("QUEUED");
            notificationRepository.save(notification);

            // Publish to Redis Pub/Sub so that LiveEventController can stream it
            // We use the same 'orchestration:global:events:track' or a dedicated one
            // We'll use the existing global events track channel and add userId/tenantId to the payload
            
            ObjectNode payload = objectMapper.createObjectNode();
            payload.put("eventId", notification.getId().toString());
            payload.put("eventType", "NOTIFICATION_" + notification.getType());
            payload.put("userId", notification.getUserId());
            payload.put("tenantId", notification.getTenantId());
            payload.put("notificationId", notification.getId().toString());
            payload.put("title", notification.getTitle());
            payload.put("message", notification.getMessage());
            payload.put("severity", notification.getSeverity());
            payload.put("status", "DELIVERED");
            payload.put("createdAt", notification.getCreatedAt().toString());

            String jsonPayload = objectMapper.writeValueAsString(payload);
            
            notification.setStatus("SENT");
            notificationRepository.save(notification);
            
            redisTemplate.convertAndSend("orchestration:global:events:track", jsonPayload);
            
            notification.setStatus("DELIVERED");
            notificationRepository.save(notification);
            
        } catch (Exception e) {
            log.error("Failed to deliver notification {}: {}", notification.getId(), e.getMessage());
            notification.setStatus("FAILED");
            notification.setErrorReason(e.getMessage());
            notificationRepository.save(notification);
            throw new RuntimeException("Delivery failed", e); // Throw to trigger DLQ retry
        }
    }
}
