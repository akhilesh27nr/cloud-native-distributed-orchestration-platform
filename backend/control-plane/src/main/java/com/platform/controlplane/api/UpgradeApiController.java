package com.platform.controlplane.api;

import com.platform.controlplane.domain.PlatformUpgrade;
import com.platform.controlplane.repository.PlatformUpgradeRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.time.OffsetDateTime;
import java.util.Map;
import java.util.HashMap;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/upgrades")
@PreAuthorize("hasAnyRole('PLATFORM_ADMIN')")
public class UpgradeApiController {

    private final PlatformUpgradeRepository upgradeRepository;

    public UpgradeApiController(PlatformUpgradeRepository upgradeRepository) {
        this.upgradeRepository = upgradeRepository;
    }

    @GetMapping
    public Page<PlatformUpgrade> getHistory(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return upgradeRepository.findAllByOrderByCreatedAtDesc(PageRequest.of(page, size));
    }

    @PostMapping
    public ResponseEntity<PlatformUpgrade> planUpgrade(@RequestBody PlatformUpgrade upgrade) {
        upgrade.setStatus(PlatformUpgrade.UpgradeStatus.PLANNED);
        upgrade.setStartedBy(getCurrentUser());
        upgrade.setCreatedAt(OffsetDateTime.now());
        return ResponseEntity.ok(upgradeRepository.save(upgrade));
    }

    @PostMapping("/{id}/start")
    public ResponseEntity<PlatformUpgrade> startUpgrade(@PathVariable UUID id) {
        return upgradeRepository.findById(id).map(u -> {
            u.setStatus(PlatformUpgrade.UpgradeStatus.IN_PROGRESS);
            u.setStartedAt(OffsetDateTime.now());
            u.setMigrationStatus("Database migrations running...");
            return ResponseEntity.ok(upgradeRepository.save(u));
        }).orElse(ResponseEntity.notFound().build());
    }

    @PostMapping("/{id}/complete")
    public ResponseEntity<PlatformUpgrade> completeUpgrade(@PathVariable UUID id, @RequestBody(required = false) Map<String, String> body) {
        return upgradeRepository.findById(id).map(u -> {
            boolean success = body == null || !"false".equalsIgnoreCase(body.getOrDefault("success", "true"));
            u.setStatus(success ? PlatformUpgrade.UpgradeStatus.SUCCEEDED : PlatformUpgrade.UpgradeStatus.FAILED);
            u.setCompletedAt(OffsetDateTime.now());
            u.setMigrationStatus(success ? "Completed successfully" : "Failed: " + (body != null ? body.getOrDefault("reason", "unknown") : "unknown"));
            return ResponseEntity.ok(upgradeRepository.save(u));
        }).orElse(ResponseEntity.notFound().build());
    }

    @PostMapping("/{id}/rollback")
    public ResponseEntity<PlatformUpgrade> rollbackUpgrade(@PathVariable UUID id) {
        return upgradeRepository.findById(id).map(u -> {
            u.setStatus(PlatformUpgrade.UpgradeStatus.ROLLED_BACK);
            u.setCompletedAt(OffsetDateTime.now());
            u.setMigrationStatus("Rolled back to version: " + u.getFromVersion());
            return ResponseEntity.ok(upgradeRepository.save(u));
        }).orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/current")
    public ResponseEntity<Map<String, Object>> getCurrentVersion() {
        // The latest succeeded upgrade defines the current version
        return upgradeRepository.findAllByOrderByCreatedAtDesc(PageRequest.of(0, 100))
            .stream()
            .filter(u -> u.getStatus() == PlatformUpgrade.UpgradeStatus.SUCCEEDED)
            .findFirst()
            .map(u -> {
                Map<String, Object> resp = new HashMap<>();
                resp.put("currentVersion", u.getToVersion());
                resp.put("deployedAt", u.getCompletedAt());
                resp.put("environment", u.getEnvironment() != null ? u.getEnvironment() : "production");
                return ResponseEntity.ok(resp);
            })
            .orElseGet(() -> {
                Map<String, Object> resp = new HashMap<>();
                resp.put("currentVersion", "1.0.0");
                resp.put("deployedAt", OffsetDateTime.now().minusDays(30));
                resp.put("environment", "production");
                return ResponseEntity.ok(resp);
            });
    }

    private String getCurrentUser() {
        try { return SecurityContextHolder.getContext().getAuthentication().getName(); }
        catch (Exception e) { return "system"; }
    }
}
