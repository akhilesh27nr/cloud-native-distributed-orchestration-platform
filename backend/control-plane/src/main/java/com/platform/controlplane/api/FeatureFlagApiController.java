package com.platform.controlplane.api;

import com.platform.controlplane.domain.FeatureFlag;
import com.platform.controlplane.repository.FeatureFlagRepository;
import com.platform.controlplane.security.TenantContext;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.HashMap;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/feature-flags")
@PreAuthorize("hasAnyRole('OPERATOR', 'PLATFORM_ADMIN')")
public class FeatureFlagApiController {

    private final FeatureFlagRepository flagRepository;

    public FeatureFlagApiController(FeatureFlagRepository flagRepository) {
        this.flagRepository = flagRepository;
    }

    @GetMapping
    public List<FeatureFlag> getAllFlags() {
        return flagRepository.findAll();
    }

    @GetMapping("/{id}")
    public ResponseEntity<FeatureFlag> getFlag(@PathVariable UUID id) {
        return flagRepository.findById(id)
            .map(ResponseEntity::ok)
            .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/by-key/{key}")
    public ResponseEntity<FeatureFlag> getFlagByKey(@PathVariable String key) {
        return flagRepository.findByFlagKey(key)
            .map(ResponseEntity::ok)
            .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/active")
    public List<FeatureFlag> getActiveFlags() {
        return flagRepository.findByEnabledTrue();
    }

    @PostMapping
    public ResponseEntity<FeatureFlag> createFlag(@RequestBody FeatureFlag flag) {
        flag.setCreatedBy(getCurrentUser());
        flag.setUpdatedBy(getCurrentUser());
        flag.setCreatedAt(OffsetDateTime.now());
        flag.setUpdatedAt(OffsetDateTime.now());
        // Auto-assign tenant if not set
        UUID tenantId = TenantContext.getTenantId();
        if (flag.getTenantId() == null && tenantId != null) {
            flag.setTenantId(tenantId);
        }
        return ResponseEntity.ok(flagRepository.save(flag));
    }

    @PutMapping("/{id}")
    public ResponseEntity<FeatureFlag> updateFlag(@PathVariable UUID id, @RequestBody FeatureFlag updates) {
        return flagRepository.findById(id).map(flag -> {
            if (updates.getName() != null) flag.setName(updates.getName());
            if (updates.getDescription() != null) flag.setDescription(updates.getDescription());
            if (updates.getEnvironment() != null) flag.setEnvironment(updates.getEnvironment());
            if (updates.getFlagType() != null) flag.setFlagType(updates.getFlagType());
            flag.setRolloutPercentage(updates.getRolloutPercentage());
            flag.setActivationAt(updates.getActivationAt());
            flag.setExpirationAt(updates.getExpirationAt());
            flag.setUpdatedBy(getCurrentUser());
            flag.setUpdatedAt(OffsetDateTime.now());
            return ResponseEntity.ok(flagRepository.save(flag));
        }).orElse(ResponseEntity.notFound().build());
    }

    @PatchMapping("/{id}/toggle")
    public ResponseEntity<FeatureFlag> toggleFlag(@PathVariable UUID id, @RequestParam boolean enabled) {
        return flagRepository.findById(id).map(flag -> {
            flag.setEnabled(enabled);
            flag.setUpdatedBy(getCurrentUser());
            flag.setUpdatedAt(OffsetDateTime.now());
            return ResponseEntity.ok(flagRepository.save(flag));
        }).orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteFlag(@PathVariable UUID id) {
        if (!flagRepository.existsById(id)) return ResponseEntity.notFound().build();
        flagRepository.deleteById(id);
        return ResponseEntity.noContent().build();
    }

    // Evaluate a flag for the current tenant context
    @GetMapping("/evaluate/{key}")
    public ResponseEntity<Map<String, Object>> evaluateFlag(@PathVariable String key) {
        return flagRepository.findByFlagKey(key).map(flag -> {
            boolean active = flag.isEnabled();
            // Check scheduling
            OffsetDateTime now = OffsetDateTime.now();
            if (flag.getActivationAt() != null && now.isBefore(flag.getActivationAt())) active = false;
            if (flag.getExpirationAt() != null && now.isAfter(flag.getExpirationAt())) active = false;
            // Check percentage rollout (deterministic by tenantId hash)
            UUID tenantId = TenantContext.getTenantId();
            if (active && flag.getRolloutPercentage() < 100 && tenantId != null) {
                int hash = Math.abs(tenantId.hashCode() % 100);
                active = hash < flag.getRolloutPercentage();
            }
            Map<String, Object> resp = new HashMap<>();
            resp.put("key", key);
            resp.put("enabled", active);
            resp.put("rolloutPercentage", flag.getRolloutPercentage());
            resp.put("environment", flag.getEnvironment());
            return ResponseEntity.ok(resp);
        }).orElseGet(() -> {
            Map<String, Object> resp = new HashMap<>();
            resp.put("key", key);
            resp.put("enabled", false);
            resp.put("reason", "flag_not_found");
            return ResponseEntity.ok(resp);
        });
    }

    private String getCurrentUser() {
        try { return SecurityContextHolder.getContext().getAuthentication().getName(); }
        catch (Exception e) { return "system"; }
    }
}
