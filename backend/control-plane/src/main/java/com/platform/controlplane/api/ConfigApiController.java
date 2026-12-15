package com.platform.controlplane.api;

import com.platform.controlplane.domain.PlatformConfig;
import com.platform.controlplane.repository.PlatformConfigRepository;
import com.platform.controlplane.security.TenantContext;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/config")
@PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'SUPER_ADMIN')")
public class ConfigApiController {

    @Autowired
    private PlatformConfigRepository configRepository;

    @GetMapping
    public ResponseEntity<?> getConfigs() {
        String tenantId = TenantContext.getTenantId() != null ? TenantContext.getTenantId().toString() : "system";
        List<PlatformConfig> configs = configRepository.findByTenantId(tenantId);
        if (configs.isEmpty()) {
            // Initialize defaults if empty
            String user = SecurityContextHolder.getContext().getAuthentication().getName();
            configs = List.of(
                configRepository.save(new PlatformConfig("platform.workers.max_concurrency", "50", "Global default worker concurrency limit", tenantId, user)),
                configRepository.save(new PlatformConfig("platform.queues.default_ttl", "86400", "Default message TTL in seconds", tenantId, user)),
                configRepository.save(new PlatformConfig("platform.features.auto_retry", "true", "Enable auto retry for failed tasks", tenantId, user)),
                configRepository.save(new PlatformConfig("platform.database.max_connections", "200", "Maximum active DB connections allowed", tenantId, user))
            );
        }
        return ResponseEntity.ok(configs);
    }

    @PatchMapping("/{id}")
    public ResponseEntity<?> updateConfig(@PathVariable UUID id, @RequestBody Map<String, String> payload) {
        return configRepository.findById(id).map(config -> {
            config.setConfigValue(payload.get("configValue"));
            config.setUpdatedBy(SecurityContextHolder.getContext().getAuthentication().getName());
            return ResponseEntity.ok(configRepository.save(config));
        }).orElse(ResponseEntity.notFound().build());
    }
}
