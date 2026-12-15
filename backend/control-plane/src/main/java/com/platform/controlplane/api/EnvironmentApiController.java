package com.platform.controlplane.api;

import com.platform.controlplane.domain.PlatformEnvironment;
import com.platform.controlplane.repository.PlatformEnvironmentRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.HashMap;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/environments")
@PreAuthorize("hasAnyRole('OPERATOR', 'PLATFORM_ADMIN')")
public class EnvironmentApiController {

    private final PlatformEnvironmentRepository envRepository;
    private final JdbcTemplate jdbcTemplate;

    public EnvironmentApiController(PlatformEnvironmentRepository envRepository, JdbcTemplate jdbcTemplate) {
        this.envRepository = envRepository;
        this.jdbcTemplate = jdbcTemplate;
    }

    @GetMapping
    public List<PlatformEnvironment> getAll() {
        List<PlatformEnvironment> envs = envRepository.findAll();
        // If empty, seed defaults
        if (envs.isEmpty()) {
            seedDefaultEnvironments();
            envs = envRepository.findAll();
        }
        return envs;
    }

    @GetMapping("/{id}")
    public ResponseEntity<PlatformEnvironment> get(@PathVariable UUID id) {
        return envRepository.findById(id)
            .map(ResponseEntity::ok)
            .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    public ResponseEntity<PlatformEnvironment> create(@RequestBody PlatformEnvironment env) {
        env.setCreatedAt(OffsetDateTime.now());
        env.setUpdatedAt(OffsetDateTime.now());
        return ResponseEntity.ok(envRepository.save(env));
    }

    @PutMapping("/{id}")
    public ResponseEntity<PlatformEnvironment> update(@PathVariable UUID id, @RequestBody PlatformEnvironment updates) {
        return envRepository.findById(id).map(env -> {
            if (updates.getName() != null) env.setName(updates.getName());
            if (updates.getEnvType() != null) env.setEnvType(updates.getEnvType());
            if (updates.getStatus() != null) env.setStatus(updates.getStatus());
            if (updates.getCurrentVersion() != null) env.setCurrentVersion(updates.getCurrentVersion());
            if (updates.getRegion() != null) env.setRegion(updates.getRegion());
            if (updates.getBaseUrl() != null) env.setBaseUrl(updates.getBaseUrl());
            if (updates.getNotes() != null) env.setNotes(updates.getNotes());
            env.setActiveWorkers(updates.getActiveWorkers());
            env.setActiveUsers(updates.getActiveUsers());
            env.setActiveOrders(updates.getActiveOrders());
            env.setUpdatedAt(OffsetDateTime.now());
            return ResponseEntity.ok(envRepository.save(env));
        }).orElse(ResponseEntity.notFound().build());
    }

    @PatchMapping("/{id}/health")
    public ResponseEntity<Map<String, Object>> getEnvHealth(@PathVariable UUID id) {
        return envRepository.findById(id).map(env -> {
            // Derive health from real DB data for "production" type
            long onlineWorkers = 0;
            if (env.getEnvType() == PlatformEnvironment.EnvironmentType.PRODUCTION) {
                try { onlineWorkers = jdbcTemplate.queryForObject("SELECT count(*) FROM workers WHERE status IN ('IDLE','ACTIVE','FULL','ONLINE')", Long.class); }
                catch (Exception ignored) { org.slf4j.LoggerFactory.getLogger(this.getClass()).error("Exception ignored", ignored); }
            }
            Map<String, Object> resp = new HashMap<>();
            resp.put("environmentId", id);
            resp.put("name", env.getName());
            resp.put("status", env.getStatus().name());
            resp.put("activeWorkers", onlineWorkers > 0 ? onlineWorkers : env.getActiveWorkers());
            resp.put("checkedAt", OffsetDateTime.now());
            return ResponseEntity.ok(resp);
        }).orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable UUID id) {
        if (!envRepository.existsById(id)) return ResponseEntity.notFound().build();
        envRepository.deleteById(id);
        return ResponseEntity.noContent().build();
    }

    private void seedDefaultEnvironments() {
        PlatformEnvironment[] defaults = {
            createEnv("Development", PlatformEnvironment.EnvironmentType.DEVELOPMENT, "1.0.0-dev"),
            createEnv("Testing", PlatformEnvironment.EnvironmentType.TESTING, "1.0.0-test"),
            createEnv("QA", PlatformEnvironment.EnvironmentType.QA, "1.0.0-qa"),
            createEnv("Staging", PlatformEnvironment.EnvironmentType.STAGING, "1.0.0-staging"),
            createEnv("Production", PlatformEnvironment.EnvironmentType.PRODUCTION, "1.0.0"),
        };
        for (PlatformEnvironment env : defaults) {
            envRepository.save(env);
        }
    }

    private PlatformEnvironment createEnv(String name, PlatformEnvironment.EnvironmentType type, String version) {
        PlatformEnvironment env = new PlatformEnvironment();
        env.setName(name);
        env.setEnvType(type);
        env.setCurrentVersion(version);
        env.setStatus(PlatformEnvironment.EnvironmentStatus.HEALTHY);
        env.setRegion("local");
        return env;
    }
}
