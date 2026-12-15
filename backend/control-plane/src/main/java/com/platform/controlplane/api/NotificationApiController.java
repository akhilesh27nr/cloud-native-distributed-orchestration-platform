package com.platform.controlplane.api;

import com.platform.controlplane.domain.NotificationPreference;
import com.platform.controlplane.domain.PlatformNotification;
import com.platform.controlplane.repository.NotificationPreferenceRepository;
import com.platform.controlplane.repository.PlatformNotificationRepository;
import com.platform.controlplane.security.TenantContext;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/notifications")
@PreAuthorize("isAuthenticated()")
public class NotificationApiController {

    @Autowired
    private PlatformNotificationRepository notificationRepository;
    
    @Autowired
    private NotificationPreferenceRepository preferenceRepository;

    @GetMapping
    public ResponseEntity<?> getNotifications(@RequestParam(defaultValue = "0") int page, 
                                              @RequestParam(defaultValue = "20") int size,
                                              @RequestHeader(value = "X-User-ID", required = false) String headerUserId) {
        String tenantId = resolveTenantId();
        String userId = resolveUserId(headerUserId);

        Page<PlatformNotification> notifications = notificationRepository.findByTenantIdAndUserId(tenantId, userId, PageRequest.of(page, size, Sort.by("createdAt").descending()));
        long unreadCount = notificationRepository.countByTenantIdAndUserIdAndReadFalse(tenantId, userId);
        
        return ResponseEntity.ok(Map.of(
            "items", notifications.getContent(),
            "unreadCount", unreadCount,
            "totalItems", notifications.getTotalElements(),
            "totalPages", notifications.getTotalPages()
        ));
    }

    @PatchMapping("/{id}/read")
    public ResponseEntity<?> markAsRead(@PathVariable UUID id, @RequestHeader(value = "X-User-ID", required = false) String headerUserId) {
        String tenantId = resolveTenantId();
        String userId = resolveUserId(headerUserId);
        return notificationRepository.findById(id).map(notif -> {
            if (!tenantId.equals(notif.getTenantId()) || !userId.equals(notif.getUserId())) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
            }
            notif.setRead(true);
            return ResponseEntity.ok(notificationRepository.save(notif));
        }).orElse(ResponseEntity.notFound().build());
    }

    @PostMapping("/read-all")
    public ResponseEntity<?> markAllAsRead(@RequestHeader(value = "X-User-ID", required = false) String headerUserId) {
        String tenantId = resolveTenantId();
        String userId = resolveUserId(headerUserId);
        
        Page<PlatformNotification> notifications = notificationRepository.findByTenantIdAndUserId(tenantId, userId, PageRequest.of(0, 100));
        for (PlatformNotification n : notifications) {
            if (!n.isRead()) {
                n.setRead(true);
                notificationRepository.save(n);
            }
        }
        return ResponseEntity.ok().build();
    }

    // -------------------------------------------------------------------------
    // Preferences API
    // -------------------------------------------------------------------------
    @GetMapping("/preferences")
    public ResponseEntity<?> getPreferences(@RequestHeader(value = "X-User-ID", required = false) String headerUserId) {
        String tenantId = resolveTenantId();
        String userId = resolveUserId(headerUserId);
        
        List<NotificationPreference> preferences = preferenceRepository.findByUserIdAndTenantId(userId, tenantId);
        return ResponseEntity.ok(preferences);
    }
    
    @PutMapping("/preferences")
    public ResponseEntity<?> updatePreference(@RequestHeader(value = "X-User-ID", required = false) String headerUserId,
                                              @RequestBody NotificationPreference prefUpdate) {
        if (prefUpdate == null || prefUpdate.getNotificationType() == null || prefUpdate.getNotificationType().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "notificationType is required");
        }
        String tenantId = resolveTenantId();
        String userId = resolveUserId(headerUserId);
        
        Optional<NotificationPreference> existing = preferenceRepository.findByUserIdAndTenantIdAndNotificationType(userId, tenantId, prefUpdate.getNotificationType());
        
        NotificationPreference pref;
        if (existing.isPresent()) {
            pref = existing.get();
            pref.setEnabled(prefUpdate.isEnabled());
            pref.setChannel(prefUpdate.getChannel());
        } else {
            pref = new NotificationPreference(userId, tenantId, prefUpdate.getNotificationType(), prefUpdate.isEnabled(), prefUpdate.getChannel());
        }
        
        return ResponseEntity.ok(preferenceRepository.save(pref));
    }

    private String resolveTenantId() {
        return TenantContext.getTenantId() != null
                ? TenantContext.getTenantId().toString()
                : "11111111-1111-1111-1111-111111111111";
    }

    private String resolveUserId(String headerUserId) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.isAuthenticated() && auth.getName() != null
                && !"anonymousUser".equals(auth.getName()) && !"local-dev".equals(auth.getName())) {
            return auth.getName();
        }
        if (headerUserId != null && !headerUserId.isBlank()) {
            return headerUserId.trim();
        }
        return "local-dev";
    }
}
