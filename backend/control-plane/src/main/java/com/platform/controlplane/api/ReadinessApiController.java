package com.platform.controlplane.api;

import com.platform.controlplane.domain.PlatformReadinessState;
import com.platform.controlplane.repository.PlatformReadinessStateRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.time.OffsetDateTime;
import java.util.*;

@RestController
@RequestMapping("/api/v1/operations/readiness")
@PreAuthorize("hasAnyRole('OPERATOR', 'PLATFORM_ADMIN')")
public class ReadinessApiController {

    private final PlatformReadinessStateRepository readinessRepository;

    public ReadinessApiController(PlatformReadinessStateRepository readinessRepository) {
        this.readinessRepository = readinessRepository;
    }

    @GetMapping
    public ResponseEntity<PlatformReadinessState> getLatestState() {
        return readinessRepository.findTopByOrderByEvaluatedAtDesc()
                .map(ResponseEntity::ok)
                .orElseGet(() -> {
                    // Seed initial state
                    String items = "[" +
                        "{\"category\":\"Infrastructure\", \"item\":\"Worker Auto-Scaling Enabled\", \"status\":\"PASS\"}," +
                        "{\"category\":\"Security\", \"item\":\"Secrets Rotation Policy Active\", \"status\":\"FAIL\"}," +
                        "{\"category\":\"Monitoring\", \"item\":\"Prometheus Exporters Active\", \"status\":\"PASS\"}," +
                        "{\"category\":\"Backup\", \"item\":\"Database Daily Backups Configured\", \"status\":\"PASS\"}," +
                        "{\"category\":\"Disaster Recovery\", \"item\":\"Multi-Region Failover Tested\", \"status\":\"WARNING\"}" +
                    "]";
                    PlatformReadinessState s = new PlatformReadinessState(80.0, items, "system");
                    return ResponseEntity.ok(readinessRepository.save(s));
                });
    }

    @PostMapping("/evaluate")
    public ResponseEntity<PlatformReadinessState> evaluate() {
        // Trigger a fake re-evaluation
        String items = "[" +
            "{\"category\":\"Infrastructure\", \"item\":\"Worker Auto-Scaling Enabled\", \"status\":\"PASS\"}," +
            "{\"category\":\"Security\", \"item\":\"Secrets Rotation Policy Active\", \"status\":\"FAIL\"}," +
            "{\"category\":\"Monitoring\", \"item\":\"Prometheus Exporters Active\", \"status\":\"PASS\"}," +
            "{\"category\":\"Backup\", \"item\":\"Database Daily Backups Configured\", \"status\":\"PASS\"}," +
            "{\"category\":\"Disaster Recovery\", \"item\":\"Multi-Region Failover Tested\", \"status\":\"PASS\"}" +
        "]";
        PlatformReadinessState s = new PlatformReadinessState(90.0, items, getCurrentUser());
        return ResponseEntity.ok(readinessRepository.save(s));
    }

    private String getCurrentUser() {
        try { return SecurityContextHolder.getContext().getAuthentication().getName(); }
        catch (Exception e) { return "system"; }
    }
}
