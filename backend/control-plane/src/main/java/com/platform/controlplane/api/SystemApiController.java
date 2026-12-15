package com.platform.controlplane.api;

import com.platform.controlplane.domain.PlatformConfig;
import com.platform.controlplane.domain.PlatformConfigHistory;
import com.platform.controlplane.repository.PlatformConfigHistoryRepository;
import com.platform.controlplane.repository.PlatformConfigRepository;
import com.platform.controlplane.service.RabbitMQMetricsService;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.lang.management.*;
import java.time.OffsetDateTime;
import java.util.*;

@RestController
@RequestMapping("/api/v1/system")
@PreAuthorize("hasAnyRole('OPERATOR', 'PLATFORM_ADMIN')")
public class SystemApiController {

    private final RabbitMQMetricsService metricsService;
    private final PlatformConfigRepository configRepository;
    private final PlatformConfigHistoryRepository configHistoryRepository;
    private final JdbcTemplate jdbcTemplate;

    public SystemApiController(RabbitMQMetricsService metricsService,
                               PlatformConfigRepository configRepository,
                               PlatformConfigHistoryRepository configHistoryRepository,
                               JdbcTemplate jdbcTemplate) {
        this.metricsService = metricsService;
        this.configRepository = configRepository;
        this.configHistoryRepository = configHistoryRepository;
        this.jdbcTemplate = jdbcTemplate;
    }

    // ─── Queue Metrics ────────────────────────────────────────────────────────

    @GetMapping("/queues")
    public List<Map<String, Object>> getQueueMetrics() {
        return metricsService.getQueueMetrics();
    }

    // ─── Platform Config (key=configKey, value=configValue) ───────────────────

    @GetMapping("/config")
    public ResponseEntity<?> getConfig(@RequestParam(defaultValue = "SYSTEM") String tenantId) {
        return ResponseEntity.ok(configRepository.findByTenantId(tenantId));
    }

    @PostMapping("/config")
    public ResponseEntity<?> updateConfig(@RequestBody Map<String, String> body) {
        String configKey = body.get("key");
        String configValue = body.get("value");
        String description = body.getOrDefault("description", "");
        String tenantId = body.getOrDefault("tenantId", "SYSTEM");
        String reason = body.getOrDefault("reason", "");
        String currentUser = getCurrentUser();

        PlatformConfig existing = configRepository.findByTenantIdAndConfigKey(tenantId, configKey);
        String previousValue = existing != null ? existing.getConfigValue() : null;

        if (existing == null) {
            existing = new PlatformConfig(configKey, configValue, description, tenantId, currentUser);
        } else {
            existing.setConfigValue(configValue);
            existing.setUpdatedBy(currentUser);
        }
        PlatformConfig saved = configRepository.save(existing);

        // Record history
        configHistoryRepository.save(new PlatformConfigHistory(
            configKey, previousValue, configValue, currentUser, reason, tenantId
        ));

        return ResponseEntity.ok(saved);
    }

    @GetMapping("/config/history")
    public ResponseEntity<?> getConfigHistory(
            @RequestParam(required = false) String key,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        if (key != null && !key.isBlank()) {
            return ResponseEntity.ok(configHistoryRepository.findByConfigKeyOrderByChangedAtDesc(key));
        }
        return ResponseEntity.ok(configHistoryRepository.findAllByOrderByChangedAtDesc(
            PageRequest.of(page, size)));
    }

    // ─── Platform Status ──────────────────────────────────────────────────────

    @GetMapping("/platform-status")
    public Map<String, Object> getPlatformStatus() {
        Long tenants = safeCount("SELECT count(*) FROM tenants");
        Long namespaces = safeCount("SELECT count(*) FROM namespaces");
        Long workflows = safeCount("SELECT count(*) FROM workflow_executions");
        Long tasks = safeCount("SELECT count(*) FROM task_executions");
        Long workers = safeCount("SELECT count(*) FROM workers WHERE status IN ('IDLE', 'ACTIVE', 'FULL', 'ONLINE')");

        return Map.of(
            "totalTenants", tenants,
            "totalNamespaces", namespaces,
            "totalWorkflows", workflows,
            "totalTasks", tasks,
            "onlineWorkers", workers
        );
    }

    // ─── 1. Disaster Recovery ─────────────────────────────────────────────────

    @GetMapping("/disaster-recovery/status")
    public ResponseEntity<?> getDisasterRecoveryStatus() {
        // Derive DR status from real infrastructure data
        Long activeWorkers = safeCount("SELECT count(*) FROM workers WHERE status IN ('IDLE', 'ACTIVE', 'FULL', 'ONLINE')");
        Long totalWorkflows = safeCount("SELECT count(*) FROM workflow_executions WHERE status = 'RUNNING'");
        Long lastBackupAgeMinutes = safeCount(
            "SELECT COALESCE(extract(epoch from (NOW() - MAX(started_at)))/60, 9999) FROM backup_jobs WHERE status = 'COMPLETED'"
        );

        String recoveryStatus = activeWorkers > 0 ? "OPERATIONAL" : "DEGRADED";
        String rpoStatus = lastBackupAgeMinutes != null && lastBackupAgeMinutes < 240 ? "WITHIN_POLICY" : "BREACHED";

        Map<String, Object> plan = new LinkedHashMap<>();
        plan.put("recoveryStatus", recoveryStatus);
        plan.put("rpoMinutes", 240);
        plan.put("rtoMinutes", 60);
        plan.put("lastBackupAgeMinutes", lastBackupAgeMinutes);
        plan.put("rpoStatus", rpoStatus);
        plan.put("activeWorkers", activeWorkers);
        plan.put("activeWorkflows", totalWorkflows);
        plan.put("serviceRecoveryOrder", List.of("PostgreSQL", "Redis", "RabbitMQ", "Control Plane", "Worker Agents"));
        plan.put("validationTimestamp", OffsetDateTime.now());
        plan.put("recommendations", buildDrRecommendations(activeWorkers, lastBackupAgeMinutes));
        return ResponseEntity.ok(plan);
    }

    @GetMapping("/disaster-recovery/history")
    public ResponseEntity<?> getDrHistory() {
        // Return backup job history as DR history evidence
        List<Map<String, Object>> history = jdbcTemplate.queryForList(
            "SELECT id, status, started_at, completed_at FROM backup_jobs ORDER BY started_at DESC LIMIT 20"
        );
        return ResponseEntity.ok(history);
    }

    @PostMapping("/disaster-recovery/validate")
    public ResponseEntity<?> validateDrReadiness() {
        Long workers = safeCount("SELECT count(*) FROM workers WHERE status IN ('IDLE', 'ACTIVE', 'FULL', 'ONLINE')");
        Long recentBackup = safeCount("SELECT count(*) FROM backup_jobs WHERE status = 'COMPLETED' AND started_at > ?", OffsetDateTime.now().minusHours(24));

        boolean ready = workers != null && workers > 0 && recentBackup != null && recentBackup > 0;
        return ResponseEntity.ok(Map.of(
            "drReady", ready,
            "checks", Map.of(
                "workersOnline", workers != null && workers > 0,
                "recentBackupExists", recentBackup != null && recentBackup > 0
            ),
            "validatedAt", OffsetDateTime.now()
        ));
    }

    // ─── 2. High Availability ─────────────────────────────────────────────────

    @GetMapping("/ha/status")
    public ResponseEntity<?> getHaStatus() {
        Long onlineWorkers = safeCount("SELECT count(*) FROM workers WHERE status IN ('IDLE', 'ACTIVE', 'FULL', 'ONLINE')");
        Long offlineWorkers = safeCount("SELECT count(*) FROM workers WHERE status IN ('OFFLINE', 'LOST')");
        Long drainedWorkers = safeCount("SELECT count(*) FROM workers WHERE status = 'DRAINING'");

        // DB health via query latency
        long dbStart = System.currentTimeMillis();
        jdbcTemplate.queryForObject("SELECT 1", Integer.class);
        long dbLatencyMs = System.currentTimeMillis() - dbStart;

        // Queue cluster info from RabbitMQ metrics
        List<Map<String, Object>> queues = metricsService.getQueueMetrics();
        long totalMessages = queues.stream()
            .mapToLong(q -> ((Number) q.getOrDefault("messages", 0L)).longValue())
            .sum();

        Map<String, Object> ha = new LinkedHashMap<>();
        ha.put("workerNodes", Map.of(
            "online", onlineWorkers,
            "offline", offlineWorkers,
            "draining", drainedWorkers,
            "redundant", onlineWorkers != null && onlineWorkers >= 2
        ));
        ha.put("database", Map.of(
            "status", dbLatencyMs < 100 ? "HEALTHY" : "DEGRADED",
            "latencyMs", dbLatencyMs,
            "replication", "PRIMARY"
        ));
        ha.put("messageQueue", Map.of(
            "status", !queues.isEmpty() ? "HEALTHY" : "UNAVAILABLE",
            "queueCount", queues.size(),
            "totalMessages", totalMessages
        ));
        ha.put("overallStatus", (onlineWorkers != null && onlineWorkers > 0 && dbLatencyMs < 500) ? "HEALTHY" : "DEGRADED");
        ha.put("checkedAt", OffsetDateTime.now());

        return ResponseEntity.ok(ha);
    }

    // ─── 3. Deployment Management ────────────────────────────────────────────

    @GetMapping("/deployments")
    public ResponseEntity<?> getDeployments(@RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        // Stored in config as deployment records
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
            "SELECT id, config_key as deployment_id, config_value as payload, updated_at FROM platform_config WHERE config_key LIKE 'deploy:%' ORDER BY updated_at DESC LIMIT ? OFFSET ?",
            size, page * size
        );
        return ResponseEntity.ok(rows);
    }

    @PostMapping("/deployments")
    public ResponseEntity<?> recordDeployment(@RequestBody Map<String, Object> deployment) {
        String deploymentKey = "deploy:" + UUID.randomUUID();
        String tenantId = "SYSTEM";
        String user = getCurrentUser();

        // Serialize deployment info into config value
        String payload = String.format(
            "{\"version\":\"%s\",\"environment\":\"%s\",\"gitCommit\":\"%s\",\"branch\":\"%s\",\"deployedBy\":\"%s\",\"status\":\"DEPLOYED\"}",
            deployment.getOrDefault("version", "unknown"),
            deployment.getOrDefault("environment", "production"),
            deployment.getOrDefault("gitCommit", "unknown"),
            deployment.getOrDefault("branch", "main"),
            user
        );

        PlatformConfig config = new PlatformConfig(deploymentKey, payload, "Deployment record", tenantId, user);
        configRepository.save(config);
        configHistoryRepository.save(new PlatformConfigHistory(deploymentKey, null, payload, user, "New deployment", tenantId));

        return ResponseEntity.ok(Map.of("recorded", true, "key", deploymentKey));
    }

    // ─── 8. Data Retention ───────────────────────────────────────────────────

    @GetMapping("/retention")
    public ResponseEntity<?> getRetentionPolicies() {
        List<Map<String, Object>> policies = new ArrayList<>();
        String[] policyKeys = {
            "retention:workflow_history_days",
            "retention:task_history_days",
            "retention:audit_records_days",
            "retention:logs_days",
            "retention:security_events_days",
            "retention:queue_events_days"
        };
        String[] defaultValues = {"90", "30", "365", "14", "180", "7"};
        String[] labels = {"Workflow History", "Task History", "Audit Records", "Logs", "Security Events", "Queue Events"};

        for (int i = 0; i < policyKeys.length; i++) {
            PlatformConfig cfg = configRepository.findByTenantIdAndConfigKey("SYSTEM", policyKeys[i]);
            String value = cfg != null ? cfg.getConfigValue() : defaultValues[i];
            policies.add(Map.of(
                "key", policyKeys[i],
                "label", labels[i],
                "retentionDays", Integer.parseInt(value),
                "description", "Retention period for " + labels[i]
            ));
        }
        return ResponseEntity.ok(policies);
    }

    @PostMapping("/retention")
    public ResponseEntity<?> updateRetentionPolicy(@RequestBody Map<String, Object> body) {
        String key = (String) body.get("key");
        String value = String.valueOf(body.get("retentionDays"));
        String user = getCurrentUser();

        PlatformConfig existing = configRepository.findByTenantIdAndConfigKey("SYSTEM", key);
        String previousValue = existing != null ? existing.getConfigValue() : null;

        if (existing == null) {
            existing = new PlatformConfig(key, value, "Retention policy", "SYSTEM", user);
        } else {
            existing.setConfigValue(value);
            existing.setUpdatedBy(user);
        }
        configRepository.save(existing);
        configHistoryRepository.save(new PlatformConfigHistory(key, previousValue, value, user, "Retention policy update", "SYSTEM"));

        return ResponseEntity.ok(Map.of("updated", true, "key", key, "retentionDays", value));
    }

    // ─── 9. Platform Diagnostics ──────────────────────────────────────────────

    @GetMapping("/diagnostics")
    public ResponseEntity<?> getDiagnostics() {
        Map<String, Object> diagnostics = new LinkedHashMap<>();

        // JVM: Memory
        MemoryMXBean memBean = ManagementFactory.getMemoryMXBean();
        MemoryUsage heapUsage = memBean.getHeapMemoryUsage();
        MemoryUsage nonHeapUsage = memBean.getNonHeapMemoryUsage();

        diagnostics.put("jvmHeap", Map.of(
            "usedBytes", heapUsage.getUsed(),
            "maxBytes", heapUsage.getMax(),
            "usedMb", heapUsage.getUsed() / 1024 / 1024,
            "maxMb", heapUsage.getMax() / 1024 / 1024,
            "usedPercent", heapUsage.getMax() > 0 ? (heapUsage.getUsed() * 100.0 / heapUsage.getMax()) : 0
        ));
        diagnostics.put("jvmNonHeap", Map.of(
            "usedMb", nonHeapUsage.getUsed() / 1024 / 1024,
            "committedMb", nonHeapUsage.getCommitted() / 1024 / 1024
        ));

        // JVM: Threads
        ThreadMXBean threadBean = ManagementFactory.getThreadMXBean();
        diagnostics.put("threads", Map.of(
            "count", threadBean.getThreadCount(),
            "daemonCount", threadBean.getDaemonThreadCount(),
            "peakCount", threadBean.getPeakThreadCount()
        ));

        // JVM: GC
        List<Map<String, Object>> gcStats = new ArrayList<>();
        for (GarbageCollectorMXBean gcBean : ManagementFactory.getGarbageCollectorMXBeans()) {
            gcStats.add(Map.of(
                "name", gcBean.getName(),
                "collectionCount", gcBean.getCollectionCount(),
                "collectionTimeMs", gcBean.getCollectionTime()
            ));
        }
        diagnostics.put("garbageCollectors", gcStats);

        // JVM: Runtime
        RuntimeMXBean runtimeBean = ManagementFactory.getRuntimeMXBean();
        diagnostics.put("runtime", Map.of(
            "uptimeMs", runtimeBean.getUptime(),
            "vmName", runtimeBean.getVmName(),
            "vmVersion", runtimeBean.getVmVersion()
        ));

        // DB: Connection pool & active queries
        try {
            Long dbConnections = jdbcTemplate.queryForObject(
                "SELECT count(*) FROM pg_stat_activity WHERE state = 'active'", Long.class
            );
            Long totalConnections = jdbcTemplate.queryForObject(
                "SELECT count(*) FROM pg_stat_activity", Long.class
            );
            diagnostics.put("database", Map.of(
                "activeConnections", dbConnections,
                "totalConnections", totalConnections
            ));
        } catch (Exception e) {
            diagnostics.put("database", Map.of("error", e.getMessage()));
        }

        // Queue: backlog
        try {
            List<Map<String, Object>> queues = metricsService.getQueueMetrics();
            long totalBacklog = queues.stream()
                .mapToLong(q -> ((Number) q.getOrDefault("messages", 0L)).longValue())
                .sum();
            diagnostics.put("queueBacklog", Map.of("totalMessages", totalBacklog, "queueCount", queues.size()));
        } catch (Exception e) {
            diagnostics.put("queueBacklog", Map.of("error", e.getMessage()));
        }

        diagnostics.put("capturedAt", OffsetDateTime.now());
        return ResponseEntity.ok(diagnostics);
    }

    // ─── 10. Health Score ────────────────────────────────────────────────────

    @GetMapping("/health-score")
    public ResponseEntity<?> getHealthScore() {
        Map<String, Object> scores = new LinkedHashMap<>();
        int totalScore = 0;
        int maxScore = 0;

        // 1. Infrastructure (workers online) — max 20pts
        Long onlineWorkers = safeCount("SELECT count(*) FROM workers WHERE status IN ('IDLE', 'ACTIVE', 'FULL', 'ONLINE')");
        Long totalWorkers = safeCount("SELECT count(*) FROM workers");
        int infraScore = totalWorkers != null && totalWorkers > 0
            ? (int) Math.round((onlineWorkers.doubleValue() / totalWorkers) * 20)
            : 0;
        scores.put("infrastructure", Map.of("score", infraScore, "max", 20,
            "detail", onlineWorkers + "/" + totalWorkers + " workers online"));
        totalScore += infraScore; maxScore += 20;

        // 2. Workflow Success Rate — max 20pts
        OffsetDateTime oneHourAgo = OffsetDateTime.now().minusHours(1);
        Long wfTotal = safeCount("SELECT count(*) FROM workflow_executions WHERE created_at > ?", oneHourAgo);
        Long wfSuccess = safeCount("SELECT count(*) FROM workflow_executions WHERE status = 'SUCCEEDED' AND created_at > ?", oneHourAgo);
        int wfScore = wfTotal != null && wfTotal > 0
            ? (int) Math.round((wfSuccess.doubleValue() / wfTotal) * 20)
            : 20; // no executions = healthy assumption
        scores.put("workflowSuccessRate", Map.of("score", wfScore, "max", 20,
            "detail", wfSuccess + "/" + wfTotal + " workflows succeeded (last hour)"));
        totalScore += wfScore; maxScore += 20;

        // 3. Queue Health — max 15pts
        List<Map<String, Object>> queues = Collections.emptyList();
        try { queues = metricsService.getQueueMetrics(); } catch (Exception ignored) { org.slf4j.LoggerFactory.getLogger(this.getClass()).error("Exception ignored", ignored); }
        long maxBacklog = queues.stream()
            .mapToLong(q -> ((Number) q.getOrDefault("messages", 0L)).longValue()).max().orElse(0L);
        int queueScore = maxBacklog < 100 ? 15 : maxBacklog < 500 ? 10 : maxBacklog < 1000 ? 5 : 0;
        scores.put("queueHealth", Map.of("score", queueScore, "max", 15,
            "detail", "Max queue backlog: " + maxBacklog));
        totalScore += queueScore; maxScore += 15;

        // 4. Task Success Rate — max 15pts
        Long taskTotal = safeCount("SELECT count(*) FROM task_executions WHERE queued_at > ?", oneHourAgo);
        Long taskFailed = safeCount("SELECT count(*) FROM task_executions WHERE status = 'FAILED' AND queued_at > ?", oneHourAgo);
        double taskFailRate = taskTotal != null && taskTotal > 0 ? taskFailed.doubleValue() / taskTotal : 0;
        int taskScore = taskFailRate < 0.01 ? 15 : taskFailRate < 0.05 ? 10 : taskFailRate < 0.1 ? 5 : 0;
        scores.put("taskSuccessRate", Map.of("score", taskScore, "max", 15,
            "detail", String.format("%.1f%% task failure rate (last hour)", taskFailRate * 100)));
        totalScore += taskScore; maxScore += 15;

        // 5. Database Performance — max 15pts
        long dbLatencyMs = 9999;
        try {
            long t = System.currentTimeMillis();
            jdbcTemplate.queryForObject("SELECT 1", Integer.class);
            dbLatencyMs = System.currentTimeMillis() - t;
        } catch (Exception ignored) { org.slf4j.LoggerFactory.getLogger(this.getClass()).error("Exception ignored", ignored); }
        int dbScore = dbLatencyMs < 10 ? 15 : dbLatencyMs < 50 ? 12 : dbLatencyMs < 100 ? 8 : dbLatencyMs < 500 ? 4 : 0;
        scores.put("databasePerformance", Map.of("score", dbScore, "max", 15,
            "detail", "DB query latency: " + dbLatencyMs + "ms"));
        totalScore += dbScore; maxScore += 15;

        // 6. Security Alerts — max 15pts
        Long criticalAlerts = safeCount("SELECT count(*) FROM platform_alerts WHERE severity = 'CRITICAL' AND status = 'OPEN'");
        int secScore = criticalAlerts == null || criticalAlerts == 0 ? 15 : criticalAlerts < 3 ? 8 : 0;
        scores.put("securityAlerts", Map.of("score", secScore, "max", 15,
            "detail", criticalAlerts + " critical open alerts"));
        totalScore += secScore; maxScore += 15;

        // Compute overall
        int overallPercent = maxScore > 0 ? (totalScore * 100 / maxScore) : 0;
        String grade = overallPercent >= 90 ? "A" : overallPercent >= 75 ? "B" : overallPercent >= 60 ? "C" : overallPercent >= 40 ? "D" : "F";
        String status = overallPercent >= 90 ? "EXCELLENT" : overallPercent >= 75 ? "GOOD" : overallPercent >= 60 ? "FAIR" : "CRITICAL";

        List<String> recommendations = buildHealthRecommendations(infraScore, wfScore, queueScore, taskScore, dbScore, secScore, onlineWorkers, criticalAlerts);

        return ResponseEntity.ok(Map.of(
            "overallScore", totalScore,
            "maxScore", maxScore,
            "overallPercent", overallPercent,
            "grade", grade,
            "status", status,
            "categories", scores,
            "recommendations", recommendations,
            "computedAt", OffsetDateTime.now()
        ));
    }

    // ─── Helpers ─────────────────────────────────────────────────────────────

    private Long safeCount(String sql, Object... args) {
        try {
            return jdbcTemplate.queryForObject(sql, Long.class, args);
        } catch (Exception e) {
            return 0L;
        }
    }

    private String getCurrentUser() {
        try {
            return SecurityContextHolder.getContext().getAuthentication().getName();
        } catch (Exception e) {
            return "system";
        }
    }

    private List<String> buildDrRecommendations(Long workers, Long backupAgeMinutes) {
        List<String> recs = new ArrayList<>();
        if (workers == null || workers < 2) recs.add("Deploy additional worker instances for redundancy (current: " + workers + ").");
        if (backupAgeMinutes == null || backupAgeMinutes > 240) recs.add("Latest backup is older than 4 hours. Run an immediate backup.");
        if (recs.isEmpty()) recs.add("Disaster recovery posture is healthy.");
        return recs;
    }

    private List<String> buildHealthRecommendations(int infra, int wf, int queue, int task, int db, int sec,
                                                    Long onlineWorkers, Long criticalAlerts) {
        List<String> recs = new ArrayList<>();
        if (infra < 15) recs.add("Scale up worker instances — current online worker count is low (" + onlineWorkers + ").");
        if (wf < 15) recs.add("Investigate failed workflows in the last hour — success rate is below target.");
        if (queue < 10) recs.add("High queue backlog detected. Consider scaling consumers or reviewing slow tasks.");
        if (task < 10) recs.add("Task failure rate exceeds threshold. Review task handler errors.");
        if (db < 10) recs.add("Database latency is elevated. Check query plans and connection pool.");
        if (sec < 10) recs.add("Critical security alerts are open (" + criticalAlerts + "). Investigate immediately.");
        if (recs.isEmpty()) recs.add("Platform health is optimal. No action required.");
        return recs;
    }
}
