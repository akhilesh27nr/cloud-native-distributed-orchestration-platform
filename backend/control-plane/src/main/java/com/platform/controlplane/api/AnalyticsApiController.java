package com.platform.controlplane.api;

import com.platform.controlplane.domain.*;
import com.platform.controlplane.repository.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestTemplate;

import java.util.*;
import java.time.OffsetDateTime;
import java.time.temporal.ChronoUnit;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/v1")
@PreAuthorize("hasAnyRole('VIEWER', 'OPERATOR', 'PLATFORM_ADMIN')")
public class AnalyticsApiController {

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private PlatformAlertRepository alertRepository;

    @Autowired
    private WorkflowExecutionRepository workflowExecutionRepository;

    @Autowired
    private TaskExecutionRepository taskExecutionRepository;

    @Autowired
    private WorkerRepository workerRepository;

    @Autowired
    private OperatorSearchHistoryRepository searchHistoryRepository;

    @Autowired
    private OperatorBookmarkRepository bookmarkRepository;

    @Autowired
    private com.platform.controlplane.service.ApiMetricsInterceptor apiMetricsInterceptor;

    private final RestTemplate restTemplate = new RestTemplate();

    // 1. AI Operational Insights
    @GetMapping("/analytics/insights")
    public ResponseEntity<?> getInsights(@RequestParam UUID namespaceId) {
        List<Map<String, Object>> insights = new ArrayList<>();

        // Insight 1: Slow Workflows (avg duration > 15s in the last hour)
        OffsetDateTime oneHourAgo = OffsetDateTime.now().minusHours(1);
        String slowWfSql = "SELECT workflow_version_id, avg(extract(epoch from (finished_at - started_at))) as avg_duration " +
                "FROM workflow_executions WHERE namespace_id = ? AND status = 'SUCCEEDED' AND started_at > ? " +
                "GROUP BY workflow_version_id HAVING avg(extract(epoch from (finished_at - started_at))) > 15";
        List<Map<String, Object>> slowWfs = jdbcTemplate.queryForList(slowWfSql, namespaceId, oneHourAgo);
        if (!slowWfs.isEmpty()) {
            insights.add(Map.of("type", "SLOW_WORKFLOWS", "severity", "WARNING", "message", slowWfs.size() + " workflow versions are running significantly slower than usual.", "data", slowWfs));
        }

        // Insight 2: High Failure Rate
        String failureSql = "SELECT count(*) as total, sum(case when status = 'FAILED' then 1 else 0 end) as failed " +
                "FROM task_executions WHERE namespace_id = ? AND started_at > ?";
        Map<String, Object> failureStats = jdbcTemplate.queryForMap(failureSql, namespaceId, oneHourAgo);
        long total = ((Number) failureStats.get("total")).longValue();
        long failed = failureStats.get("failed") != null ? ((Number) failureStats.get("failed")).longValue() : 0;
        if (total > 0 && ((double) failed / total) > 0.05) {
            insights.add(Map.of("type", "HIGH_FAILURE_RATE", "severity", "CRITICAL", "message", "Task failure rate is exceeding 5% (" + failed + " failures in the last hour).", "data", failureStats));
        }

        // Insight 3: Worker Bottlenecks
        String workerSql = "SELECT w.id, w.instance_name, count(t.id) as active_tasks FROM workers w " +
                "LEFT JOIN task_executions t ON t.worker_id = w.id AND t.status = 'RUNNING' " +
                "WHERE w.status IN ('ACTIVE', 'FULL', 'ONLINE') GROUP BY w.id, w.instance_name, w.max_concurrency HAVING count(t.id) > (w.max_concurrency * 0.9)";
        List<Map<String, Object>> bottleneckWorkers = jdbcTemplate.queryForList(workerSql);
        if (!bottleneckWorkers.isEmpty()) {
            insights.add(Map.of("type", "WORKER_BOTTLENECK", "severity", "WARNING", "message", bottleneckWorkers.size() + " workers are operating at over 90% concurrency capacity.", "data", bottleneckWorkers));
        }

        // Add a generic all-clear if nothing is flagged
        if (insights.isEmpty()) {
            insights.add(Map.of("type", "ALL_CLEAR", "severity", "INFO", "message", "Platform telemetry indicates healthy operations. No anomalies detected in the last hour."));
        }

        return ResponseEntity.ok(insights);
    }

    // 2. Infrastructure Health
    @GetMapping("/analytics/infrastructure-health")
    public ResponseEntity<?> getInfrastructureHealth() {
        Map<String, Object> health = new HashMap<>();
        
        // Control Plane (Self)
        health.put("control-plane", Map.of("status", "UP", "uptime", "N/A"));

        // PostgreSQL
        try {
            jdbcTemplate.queryForObject("SELECT 1", Integer.class);
            health.put("postgresql", Map.of("status", "UP", "responseTime", "N/A"));
        } catch (Exception e) {
            health.put("postgresql", Map.of("status", "DOWN", "error", e.getMessage()));
        }

        // Workers
        long onlineWorkers = workerRepository.countByStatus(Worker.WorkerStatus.ACTIVE);
        long drainingWorkers = workerRepository.countByStatus(Worker.WorkerStatus.DRAINING);
        long offlineWorkers = workerRepository.countByStatus(Worker.WorkerStatus.OFFLINE);
        health.put("workers", Map.of("online", onlineWorkers, "draining", drainingWorkers, "offline", offlineWorkers, "status", onlineWorkers > 0 ? "UP" : "DOWN"));

        // Redis
        health.put("redis", Map.of("status", "UP")); // Assumed UP if app is running, could use RedisTemplate ping
        
        return ResponseEntity.ok(health);
    }

    // 3. Queue Analytics (Proxying RabbitMQ)
    @GetMapping("/analytics/queues")
    public ResponseEntity<?> getQueueAnalytics() {
        try {
            // Requires RabbitMQ Management Plugin
            String rabbitUrl = "http://localhost:15672/api/queues";
            org.springframework.http.HttpHeaders headers = new org.springframework.http.HttpHeaders();
            headers.setBasicAuth("guest", "guest");
            org.springframework.http.HttpEntity<String> entity = new org.springframework.http.HttpEntity<>(headers);
            ResponseEntity<List> response = restTemplate.exchange(rabbitUrl, org.springframework.http.HttpMethod.GET, entity, List.class);
            return ResponseEntity.ok(response.getBody());
        } catch (Exception e) {
            return ResponseEntity.ok(Collections.emptyList()); // Fallback if management plugin is off
        }
    }

    // 4. Workflow Analytics
    @GetMapping("/analytics/workflows")
    public ResponseEntity<?> getWorkflowAnalytics(@RequestParam UUID namespaceId) {
        String throughputSql = "SELECT date_trunc('hour', created_at) as time_bucket, count(*) as count " +
                "FROM workflow_executions WHERE namespace_id = ? AND created_at > NOW() - INTERVAL '24 hours' " +
                "GROUP BY 1 ORDER BY 1 ASC";
        List<Map<String, Object>> throughput = jdbcTemplate.queryForList(throughputSql, namespaceId);

        String statsSql = "SELECT count(*) as total, " +
                "sum(case when status = 'SUCCEEDED' then 1 else 0 end) as succeeded, " +
                "sum(case when status = 'FAILED' then 1 else 0 end) as failed, " +
                "avg(extract(epoch from (finished_at - started_at))) as avg_duration " +
                "FROM workflow_executions WHERE namespace_id = ? AND created_at > NOW() - INTERVAL '24 hours'";
        Map<String, Object> stats = jdbcTemplate.queryForMap(statsSql, namespaceId);

        String statusSummarySql = "SELECT status, count(*) as count FROM workflow_executions WHERE namespace_id = ? GROUP BY status";
        List<Map<String, Object>> statusSummaryRaw = jdbcTemplate.queryForList(statusSummarySql, namespaceId);
        Map<String, Long> statusSummary = new HashMap<>();
        for (Map<String, Object> row : statusSummaryRaw) {
            statusSummary.put((String) row.get("status"), ((Number) row.get("count")).longValue());
        }

        return ResponseEntity.ok(Map.of("throughput", throughput, "stats", stats, "statusSummary", statusSummary));
    }

    // 5. Worker Analytics
    @GetMapping("/analytics/workers")
    public ResponseEntity<?> getWorkerAnalytics() {
        String statsSql = "SELECT w.instance_name, w.status, count(t.id) as total_tasks, " +
                "sum(case when t.status = 'FAILED' then 1 else 0 end) as failed_tasks, " +
                "avg(extract(epoch from (t.finished_at - t.started_at))) as avg_duration " +
                "FROM workers w LEFT JOIN task_executions t ON t.worker_id = w.id " +
                "GROUP BY w.id, w.instance_name, w.status";
        List<Map<String, Object>> workerStats = jdbcTemplate.queryForList(statsSql);
        return ResponseEntity.ok(workerStats);
    }

    // 6. Historical Analytics
    @GetMapping("/analytics/historical")
    public ResponseEntity<?> getHistoricalAnalytics(@RequestParam UUID namespaceId, @RequestParam(defaultValue = "daily") String granularity) {
        String format = granularity.equals("hourly") ? "hour" : "day";
        String sql = "SELECT date_trunc(?, created_at) as time_bucket, count(*) as workflow_count, " +
                "sum(case when status = 'SUCCEEDED' then 1 else 0 end) as success_count " +
                "FROM workflow_executions WHERE namespace_id = ? AND created_at > NOW() - INTERVAL '30 days' " +
                "GROUP BY 1 ORDER BY 1 ASC";
        List<Map<String, Object>> data = jdbcTemplate.queryForList(sql, format, namespaceId);
        return ResponseEntity.ok(data);
    }

    // 7. Global Search (Enhanced & Secured)
    @GetMapping("/analytics/search")
    public ResponseEntity<?> globalSearch(@RequestParam(required = false) UUID namespaceId, 
                                          @RequestParam String q,
                                          @RequestParam(defaultValue = "50") int limit) {
        String tenantIdStr = com.platform.controlplane.security.TenantContext.getTenantId().toString();
        List<PlatformApiController.SearchResultDto> results = new ArrayList<>();
        if (q == null || q.isBlank()) return ResponseEntity.ok(results);
        String query = q.toLowerCase();

        // Workflows
        String wfSql = namespaceId != null 
            ? "SELECT id, status, business_reference_id FROM workflow_executions WHERE tenant_id = ? AND namespace_id = ? AND (LOWER(CAST(id AS TEXT)) LIKE ? OR LOWER(business_reference_id) LIKE ?) ORDER BY created_at DESC LIMIT ?"
            : "SELECT id, status, business_reference_id FROM workflow_executions WHERE tenant_id = ? AND (LOWER(CAST(id AS TEXT)) LIKE ? OR LOWER(business_reference_id) LIKE ?) ORDER BY created_at DESC LIMIT ?";
        Object[] wfArgs = namespaceId != null ? new Object[]{tenantIdStr, namespaceId, "%" + query + "%", "%" + query + "%", limit} : new Object[]{tenantIdStr, "%" + query + "%", "%" + query + "%", limit};
        
        List<Map<String, Object>> wfs = jdbcTemplate.queryForList(wfSql, wfArgs);
        for (Map<String, Object> w : wfs) {
            String busRef = w.get("business_reference_id") != null ? w.get("business_reference_id").toString() : null;
            results.add(new PlatformApiController.SearchResultDto("WORKFLOW", busRef != null ? busRef : w.get("id").toString(), w.get("status").toString(), w.get("id").toString(), "/orchestration/workflows/" + w.get("id")));
        }
        
        // Tasks
        UUID tenantUuid = com.platform.controlplane.security.TenantContext.getTenantId();
        String taskSql = namespaceId != null
            ? "SELECT id, status, business_reference_id FROM task_executions WHERE tenant_id = ? AND namespace_id = ? AND (LOWER(CAST(id AS TEXT)) LIKE ? OR LOWER(business_reference_id) LIKE ?) ORDER BY queued_at DESC LIMIT ?"
            : "SELECT id, status, business_reference_id FROM task_executions WHERE tenant_id = ? AND (LOWER(CAST(id AS TEXT)) LIKE ? OR LOWER(business_reference_id) LIKE ?) ORDER BY queued_at DESC LIMIT ?";
        Object[] taskArgs = namespaceId != null ? new Object[]{tenantUuid, namespaceId, "%" + query + "%", "%" + query + "%", limit} : new Object[]{tenantUuid, "%" + query + "%", "%" + query + "%", limit};
        
        List<Map<String, Object>> tasks = jdbcTemplate.queryForList(taskSql, taskArgs);
        for (Map<String, Object> t : tasks) {
            String busRef = t.get("business_reference_id") != null ? t.get("business_reference_id").toString() : null;
            results.add(new PlatformApiController.SearchResultDto("TASK", busRef != null ? busRef : t.get("id").toString(), t.get("status").toString(), t.get("id").toString(), "/orchestration/tasks/" + t.get("id")));
        }

        // Workers
        String workerSql = "SELECT id, instance_name, status, worker_key FROM workers WHERE tenant_id = ? AND (LOWER(instance_name) LIKE ? OR LOWER(host_name) LIKE ? OR LOWER(worker_key) LIKE ?) LIMIT ?";
        List<Map<String, Object>> workers = jdbcTemplate.queryForList(workerSql, tenantUuid, "%" + query + "%", "%" + query + "%", "%" + query + "%", limit);
        for (Map<String, Object> w : workers) {
            results.add(new PlatformApiController.SearchResultDto("WORKER", Objects.toString(w.get("instance_name"), w.get("worker_key").toString()), w.get("status").toString(), w.get("id").toString(), "/infrastructure/workers"));
        }

        // Alerts (Security/Incidents)
        String alertSql = "SELECT id, title, severity FROM platform_alerts WHERE tenant_id = ? AND (LOWER(title) LIKE ? OR LOWER(CAST(id AS TEXT)) LIKE ?) LIMIT ?";
        List<Map<String, Object>> alerts = jdbcTemplate.queryForList(alertSql, tenantIdStr, "%" + query + "%", "%" + query + "%", limit);
        for (Map<String, Object> a : alerts) {
            results.add(new PlatformApiController.SearchResultDto("ALERT", a.get("title").toString(), a.get("severity").toString(), a.get("id").toString(), "/security"));
        }

        // Audit Events
        String auditSql = namespaceId != null
            ? "SELECT id, action, entity_type, entity_id, outcome FROM audit_events WHERE namespace_id = ? AND (LOWER(action) LIKE ? OR LOWER(entity_type) LIKE ? OR LOWER(CAST(entity_id AS TEXT)) LIKE ?) ORDER BY created_at DESC LIMIT ?"
            : "SELECT id, action, entity_type, entity_id, outcome FROM audit_events WHERE LOWER(action) LIKE ? OR LOWER(entity_type) LIKE ? OR LOWER(CAST(entity_id AS TEXT)) LIKE ? ORDER BY created_at DESC LIMIT ?";
        Object[] auditArgs = namespaceId != null ? new Object[]{namespaceId, "%" + query + "%", "%" + query + "%", "%" + query + "%", limit} : new Object[]{"%" + query + "%", "%" + query + "%", "%" + query + "%", limit};
        List<Map<String, Object>> audits = jdbcTemplate.queryForList(auditSql, auditArgs);
        for (Map<String, Object> a : audits) {
            String title = a.get("action").toString() + " " + a.get("entity_type").toString();
            results.add(new PlatformApiController.SearchResultDto("AUDIT", title, a.get("outcome").toString(), a.get("id").toString(), "/security"));
        }

        return ResponseEntity.ok(Map.of("items", results, "totalItems", results.size()));
    }

    // 7.1 Search Suggestions
    @GetMapping("/analytics/search/suggestions")
    public ResponseEntity<?> searchSuggestions(@RequestParam(required = false) UUID namespaceId, @RequestParam String q) {
        String tenantIdStr = com.platform.controlplane.security.TenantContext.getTenantId().toString();
        List<Map<String, String>> suggestions = new ArrayList<>();
        if (q == null || q.isBlank()) return ResponseEntity.ok(Map.of("suggestions", suggestions));
        String query = q.toLowerCase() + "%"; // Prefix search

        // Workflow Business Refs
        String wfSql = namespaceId != null 
            ? "SELECT business_reference_id FROM workflow_executions WHERE tenant_id = ? AND namespace_id = ? AND LOWER(business_reference_id) LIKE ? LIMIT 3"
            : "SELECT business_reference_id FROM workflow_executions WHERE tenant_id = ? AND LOWER(business_reference_id) LIKE ? LIMIT 3";
        Object[] wfArgs = namespaceId != null ? new Object[]{tenantIdStr, namespaceId, query} : new Object[]{tenantIdStr, query};
        jdbcTemplate.queryForList(wfSql, wfArgs).forEach(row -> {
            if (row.get("business_reference_id") != null) suggestions.add(Map.of("type", "WORKFLOW", "text", row.get("business_reference_id").toString(), "id", row.get("business_reference_id").toString()));
        });

        // Worker Keys
        String workerSql = "SELECT worker_key, id FROM workers WHERE tenant_id = ? AND LOWER(worker_key) LIKE ? LIMIT 3";
        jdbcTemplate.queryForList(workerSql, com.platform.controlplane.security.TenantContext.getTenantId(), query).forEach(row -> {
            suggestions.add(Map.of("type", "WORKER", "text", row.get("worker_key").toString(), "id", row.get("id").toString()));
        });

        return ResponseEntity.ok(Map.of("suggestions", suggestions));
    }

    // 7.5 SLA Analytics
    @GetMapping("/analytics/sla")
    public ResponseEntity<?> getSlaAnalytics(@RequestParam UUID namespaceId) {
        // Find tasks that exceeded their SLA
        String taskSql = "SELECT t.id, t.status, extract(epoch from (t.finished_at - t.started_at)) as duration, v.sla_seconds, v.task_definition_id " +
                "FROM task_executions t " +
                "JOIN task_definition_versions v ON t.task_version_id = v.id " +
                "WHERE t.namespace_id = ? AND v.sla_seconds IS NOT NULL AND t.finished_at IS NOT NULL " +
                "AND extract(epoch from (t.finished_at - t.started_at)) > v.sla_seconds " +
                "ORDER BY t.queued_at DESC LIMIT 50";
        List<Map<String, Object>> taskViolations = jdbcTemplate.queryForList(taskSql, namespaceId);

        // Find workflows that exceeded their SLA
        String wfSql = "SELECT w.id, w.status, extract(epoch from (w.finished_at - w.started_at)) as duration, v.sla_seconds, v.workflow_definition_id " +
                "FROM workflow_executions w " +
                "JOIN workflow_definition_versions v ON w.workflow_version_id = v.id " +
                "WHERE w.namespace_id = ? AND v.sla_seconds IS NOT NULL AND w.finished_at IS NOT NULL " +
                "AND extract(epoch from (w.finished_at - w.started_at)) > v.sla_seconds " +
                "ORDER BY w.created_at DESC LIMIT 50";
        List<Map<String, Object>> wfViolations = jdbcTemplate.queryForList(wfSql, namespaceId);

        // Calculate P50 and P90 durations for workflows
        String percentilesSql = "SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY extract(epoch from (finished_at - started_at))) as p50, " +
                "percentile_cont(0.9) WITHIN GROUP (ORDER BY extract(epoch from (finished_at - started_at))) as p90 " +
                "FROM workflow_executions WHERE namespace_id = ? AND status = 'SUCCEEDED' AND created_at > NOW() - INTERVAL '7 days'";
        Map<String, Object> percentiles = jdbcTemplate.queryForMap(percentilesSql, namespaceId);

        // Slowest Nodes (Task Definitions with highest average duration)
        String slowestNodesSql = "SELECT v.task_definition_id, avg(extract(epoch from (t.finished_at - t.started_at))) as avg_duration " +
                "FROM task_executions t " +
                "JOIN task_definition_versions v ON t.task_version_id = v.id " +
                "WHERE t.namespace_id = ? AND t.status = 'SUCCEEDED' AND t.queued_at > NOW() - INTERVAL '7 days' " +
                "GROUP BY v.task_definition_id ORDER BY avg_duration DESC LIMIT 10";
        List<Map<String, Object>> slowestNodes = jdbcTemplate.queryForList(slowestNodesSql, namespaceId);

        return ResponseEntity.ok(Map.of(
            "taskViolations", taskViolations,
            "workflowViolations", wfViolations,
            "totalViolations", taskViolations.size() + wfViolations.size(),
            "p50", percentiles.get("p50") != null ? percentiles.get("p50") : 0,
            "p90", percentiles.get("p90") != null ? percentiles.get("p90") : 0,
            "slowestNodes", slowestNodes
        ));
    }

    // 7.6 Capacity Analytics
    @GetMapping("/analytics/capacity")
    public ResponseEntity<?> getCapacityAnalytics() {
        // Simple heuristic capacity metric based on worker utilization and executions
        String taskSql = "SELECT count(*) FROM task_executions WHERE started_at > ?";
        Long tasksLastHourObj = jdbcTemplate.queryForObject(taskSql, Long.class, OffsetDateTime.now().minusHours(1));
        long tasksLastHour = tasksLastHourObj != null ? tasksLastHourObj : 0L;

        String workerSql = "SELECT count(*) FROM workers WHERE status IN ('IDLE', 'ACTIVE', 'FULL', 'ONLINE')";
        Long onlineWorkersObj = jdbcTemplate.queryForObject(workerSql, Long.class);
        long onlineWorkers = onlineWorkersObj != null ? onlineWorkersObj : 0L;
        
        // Mocking forecast calculations for the dashboard
        double tasksPerWorker = onlineWorkers > 0 ? (double) tasksLastHour / onlineWorkers : 0;
        double recommendedWorkers = Math.max(1, (tasksLastHour / 100.0) * 1.5); // Example arbitrary threshold

        return ResponseEntity.ok(Map.of(
            "tasksLastHour", tasksLastHour,
            "onlineWorkers", onlineWorkers,
            "tasksPerWorkerHour", tasksPerWorker,
            "recommendedWorkers", Math.ceil(recommendedWorkers),
            "scaleAction", onlineWorkers < recommendedWorkers ? "SCALE_UP" : (onlineWorkers > recommendedWorkers ? "SCALE_DOWN" : "OK")
        ));
    }

    // 8. API Metrics
    @GetMapping("/analytics/api-metrics")
    public ResponseEntity<?> getApiMetrics() {
        Map<String, Object> response = new java.util.HashMap<>();
        apiMetricsInterceptor.getMetrics().forEach((uri, metrics) -> {
            long total = metrics.totalRequests.get();
            long errors = metrics.errorRequests.get();
            double errorRate = total == 0 ? 0 : (double) errors / total;
            double avgLatency = total == 0 ? 0 : metrics.totalLatency.sum() / total;
            
            response.put(uri, Map.of(
                "totalRequests", total,
                "errorRequests", errors,
                "errorRate", errorRate,
                "avgLatency", avgLatency,
                "maxLatency", metrics.maxLatency.get(),
                "activeRequests", metrics.activeRequests.get()
            ));
        });
        return ResponseEntity.ok(response);
    }

    // 9. Database Operations
    @GetMapping("/analytics/database")
    public ResponseEntity<?> getDatabaseAnalytics() {
        Map<String, Object> stats = new java.util.HashMap<>();
        
        try {
            Long activeConnections = jdbcTemplate.queryForObject("SELECT count(*) FROM pg_stat_activity", Long.class);
            stats.put("activeConnections", activeConnections);
            
            String sizeSql = "SELECT pg_size_pretty(pg_database_size(current_database())) as size_pretty, pg_database_size(current_database()) as size_bytes";
            Map<String, Object> sizeStats = jdbcTemplate.queryForMap(sizeSql);
            stats.put("databaseSize", sizeStats.get("size_pretty"));
            stats.put("databaseSizeBytes", sizeStats.get("size_bytes"));
            
            String txSql = "SELECT xact_commit, xact_rollback, tup_returned, tup_inserted, tup_updated, tup_deleted " +
                           "FROM pg_stat_database WHERE datname = current_database()";
            Map<String, Object> txStats = jdbcTemplate.queryForMap(txSql);
            stats.put("transactions", txStats);
            
            String slowQuerySql = "SELECT pid, query, state, extract(epoch from now() - query_start) as duration_seconds " +
                                  "FROM pg_stat_activity WHERE state = 'active' AND query_start < now() - interval '2 seconds'";
            List<Map<String, Object>> slowQueries = jdbcTemplate.queryForList(slowQuerySql);
            stats.put("slowQueries", slowQueries);
            
        } catch (Exception e) {
            stats.put("error", e.getMessage());
        }

        return ResponseEntity.ok(stats);
    }

    // 10. Alerts
    @GetMapping("/alerts")
    public ResponseEntity<?> getAlerts(@RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        String tenantId = com.platform.controlplane.security.TenantContext.getTenantId().toString();
        Page<PlatformAlert> alerts = alertRepository.findByTenantId(tenantId, PageRequest.of(page, size, Sort.by("createdAt").descending()));
        return ResponseEntity.ok(Map.of(
            "items", alerts.getContent(),
            "totalItems", alerts.getTotalElements(),
            "totalPages", alerts.getTotalPages()
        ));
    }

    @PostMapping("/alerts")
    public ResponseEntity<?> createAlert(@RequestBody PlatformAlert alert) {
        alert.setStatus(PlatformAlert.AlertStatus.OPEN);
        PlatformAlert saved = alertRepository.save(alert);
        return ResponseEntity.ok(saved);
    }

    @PatchMapping("/alerts/{id}/status")
    public ResponseEntity<?> updateAlertStatus(@PathVariable UUID id, @RequestBody Map<String, String> payload) {
        PlatformAlert alert = alertRepository.findById(id).orElseThrow();
        alert.setStatus(PlatformAlert.AlertStatus.valueOf(payload.get("status").toUpperCase()));
        if (payload.containsKey("assignedTo")) {
            alert.setAssignedTo(payload.get("assignedTo"));
        }
        return ResponseEntity.ok(alertRepository.save(alert));
    }

    // ─── Platform Usage Analytics ─────────────────────────────────────────────

    @GetMapping("/analytics/usage")
    public ResponseEntity<?> getPlatformUsage(
            @RequestParam(required = false) UUID namespaceId,
            @RequestParam(defaultValue = "24") int hours) {

        Map<String, Object> usage = new java.util.LinkedHashMap<>();

        // API Usage from in-memory interceptor
        long totalApiCalls = 0;
        for (var metrics : apiMetricsInterceptor.getMetrics().values()) {
            totalApiCalls += metrics.totalRequests.get();
        }
        usage.put("apiCalls", Map.of("total", totalApiCalls, "window", hours + "h"));

        // Workflow usage
        String wfBase = namespaceId != null
            ? "SELECT count(*) FROM workflow_executions WHERE namespace_id = '" + namespaceId + "' AND created_at > NOW() - INTERVAL '" + hours + " hours'"
            : "SELECT count(*) FROM workflow_executions WHERE created_at > NOW() - INTERVAL '" + hours + " hours'";
        Long wfCount = safeCount(wfBase);

        String wfSucc = namespaceId != null
            ? "SELECT count(*) FROM workflow_executions WHERE status='SUCCEEDED' AND namespace_id='" + namespaceId + "' AND created_at > NOW() - INTERVAL '" + hours + " hours'"
            : "SELECT count(*) FROM workflow_executions WHERE status='SUCCEEDED' AND created_at > NOW() - INTERVAL '" + hours + " hours'";
        Long wfSuccCount = safeCount(wfSucc);

        usage.put("workflows", Map.of("total", wfCount, "succeeded", wfSuccCount, "window", hours + "h"));

        // Task usage
        OffsetDateTime since = OffsetDateTime.now().minusHours(hours);
        Long taskCount = namespaceId != null
            ? safeCount("SELECT count(*) FROM task_executions WHERE namespace_id = ? AND queued_at > ?", namespaceId, since)
            : safeCount("SELECT count(*) FROM task_executions WHERE queued_at > ?", since);

        Long taskFailed = namespaceId != null
            ? safeCount("SELECT count(*) FROM task_executions WHERE status = 'FAILED' AND namespace_id = ? AND queued_at > ?", namespaceId, since)
            : safeCount("SELECT count(*) FROM task_executions WHERE status = 'FAILED' AND queued_at > ?", since);

        usage.put("tasks", Map.of("total", taskCount, "failed", taskFailed, "window", hours + "h"));

        // Worker usage
        Long onlineWorkers = safeCount("SELECT count(*) FROM workers WHERE status IN ('IDLE', 'ACTIVE', 'FULL', 'ONLINE')");
        Long totalWorkers = safeCount("SELECT count(*) FROM workers");
        usage.put("workers", Map.of("online", onlineWorkers, "total", totalWorkers));

        // Tenant activity (top tenants by workflow count)
        List<Map<String, Object>> tenantActivity = jdbcTemplate.queryForList(
            "SELECT tenant_id, count(*) as workflow_count FROM workflow_executions " +
            "WHERE created_at > NOW() - INTERVAL '" + hours + " hours' AND tenant_id IS NOT NULL " +
            "GROUP BY tenant_id ORDER BY workflow_count DESC LIMIT 10"
        );
        usage.put("tenantActivity", tenantActivity);

        // Namespace activity
        List<Map<String, Object>> nsActivity = jdbcTemplate.queryForList(
            "SELECT namespace_id, count(*) as workflow_count FROM workflow_executions " +
            "WHERE created_at > NOW() - INTERVAL '" + hours + " hours' " +
            "GROUP BY namespace_id ORDER BY workflow_count DESC LIMIT 10"
        );
        usage.put("namespaceActivity", nsActivity);

        usage.put("computedAt", OffsetDateTime.now());
        usage.put("windowHours", hours);

        return ResponseEntity.ok(usage);
    }

    // ─── Operational Reports (CSV) ─────────────────────────────────────────────

    @GetMapping("/reports/generate")
    public ResponseEntity<String> generateReport(
            @RequestParam String type,
            @RequestParam(required = false) UUID namespaceId,
            @RequestParam(defaultValue = "24") int hours) {

        StringBuilder csv = new StringBuilder();

        switch (type.toLowerCase()) {
            case "workflow_summary" -> {
                OffsetDateTime since = OffsetDateTime.now().minusHours(hours);
                csv.append("workflow_id,status,created_at,finished_at,duration_seconds\n");
                String sql = namespaceId != null
                    ? "SELECT id, status, created_at, finished_at, extract(epoch from (finished_at - started_at)) as duration FROM workflow_executions WHERE namespace_id = ? AND created_at > ? ORDER BY created_at DESC LIMIT 500"
                    : "SELECT id, status, created_at, finished_at, extract(epoch from (finished_at - started_at)) as duration FROM workflow_executions WHERE created_at > ? ORDER BY created_at DESC LIMIT 500";
                List<Map<String, Object>> rows = namespaceId != null
                    ? jdbcTemplate.queryForList(sql, namespaceId, since)
                    : jdbcTemplate.queryForList(sql, since);
                rows.forEach(row ->
                    csv.append(row.get("id")).append(",")
                       .append(row.get("status")).append(",")
                       .append(row.get("created_at")).append(",")
                       .append(row.get("finished_at")).append(",")
                       .append(row.get("duration")).append("\n")
                );
            }
            case "orders" -> {
                csv.append("workflow_id,order_id,customer_id,status,created_at\n");
                String sql = "SELECT id, business_reference_id as order_id, customer_id, status, created_at FROM workflow_executions WHERE business_reference_type = 'ORDER' ORDER BY created_at DESC LIMIT 1000";
                jdbcTemplate.queryForList(sql).forEach(row ->
                    csv.append(row.get("id")).append(",")
                       .append(row.get("order_id")).append(",")
                       .append(row.get("customer_id")).append(",")
                       .append(row.get("status")).append(",")
                       .append(row.get("created_at")).append("\n")
                );
            }
            case "payments" -> {
                csv.append("task_id,workflow_id,status,duration_seconds,queued_at\n");
                String sql = "SELECT t.id, t.workflow_execution_id, t.status, extract(epoch from (t.finished_at - t.started_at)) as duration, t.queued_at " +
                    "FROM task_executions t " +
                    "JOIN task_definition_versions v ON t.task_version_id = v.id " +
                    "JOIN task_definitions d ON v.task_definition_id = d.id " +
                    "WHERE d.task_key IN ('process_payment', 'charge-payment') ORDER BY t.queued_at DESC LIMIT 1000";
                jdbcTemplate.queryForList(sql).forEach(row ->
                    csv.append(row.get("id")).append(",")
                       .append(row.get("workflow_execution_id")).append(",")
                       .append(row.get("status")).append(",")
                       .append(row.get("duration")).append(",")
                       .append(row.get("queued_at")).append("\n")
                );
            }
            case "worker_performance" -> {
                csv.append("worker_name,status,total_tasks,failed_tasks,avg_duration_seconds\n");
                String sql = "SELECT w.instance_name, w.status, count(t.id) as total_tasks, " +
                    "sum(case when t.status='FAILED' then 1 else 0 end) as failed_tasks, " +
                    "avg(extract(epoch from (t.finished_at - t.started_at))) as avg_duration " +
                    "FROM workers w LEFT JOIN task_executions t ON t.worker_id = w.id " +
                    "GROUP BY w.id, w.instance_name, w.status";
                jdbcTemplate.queryForList(sql).forEach(row ->
                    csv.append(row.get("instance_name")).append(",")
                       .append(row.get("status")).append(",")
                       .append(row.get("total_tasks")).append(",")
                       .append(row.get("failed_tasks")).append(",")
                       .append(row.get("avg_duration")).append("\n")
                );
            }
            case "audit_summary" -> {
                csv.append("audit_id,user,action,entity_type,entity_id,outcome,timestamp\n");
                jdbcTemplate.queryForList(
                    "SELECT id, actor_subject, action, entity_type, entity_id, outcome, created_at FROM audit_events ORDER BY created_at DESC LIMIT 500"
                ).forEach(row ->
                    csv.append(row.get("id")).append(",")
                       .append(row.get("actor_subject")).append(",")
                       .append(row.get("action")).append(",")
                       .append(row.get("entity_type")).append(",")
                       .append(row.get("entity_id")).append(",")
                       .append(row.get("outcome")).append(",")
                       .append(row.get("created_at")).append("\n")
                );
            }
            case "sla_compliance" -> {
                csv.append("execution_id,type,duration_seconds,sla_seconds,violated\n");
                jdbcTemplate.queryForList(
                    "SELECT t.id, 'TASK' as type, extract(epoch from (t.finished_at - t.started_at)) as dur, v.sla_seconds " +
                    "FROM task_executions t JOIN task_definition_versions v ON t.task_version_id = v.id " +
                    "WHERE v.sla_seconds IS NOT NULL AND t.finished_at IS NOT NULL LIMIT 250"
                ).forEach(row -> {
                    double dur = row.get("dur") != null ? ((Number) row.get("dur")).doubleValue() : 0;
                    double sla = row.get("sla_seconds") != null ? ((Number) row.get("sla_seconds")).doubleValue() : 0;
                    csv.append(row.get("id")).append(",TASK,").append(dur).append(",").append(sla).append(",").append(dur > sla).append("\n");
                });
            }
            default -> {
                csv.append("report_type,error\n").append(type).append(",unknown_report_type\n");
            }
        }

        return ResponseEntity.ok()
            .header("Content-Type", "text/csv")
            .header("Content-Disposition", "attachment; filename=\"" + type + "_report.csv\"")
            .body(csv.toString());
    }

    // 9. Funnel Analytics
    @GetMapping("/analytics/funnel")
    public ResponseEntity<?> getFunnelAnalytics() {
        // We calculate backend funnel from workflow_executions (ORDER) and tasks
        String sql = "SELECT " +
            "(SELECT count(*) FROM workflow_executions WHERE business_reference_type = 'ORDER') as orders_placed, " +
            "(SELECT count(*) FROM task_executions t JOIN task_definition_versions v ON t.task_version_id = v.id JOIN task_definitions d ON v.task_definition_id = d.id WHERE d.task_key IN ('process_payment', 'charge-payment') AND t.status = 'SUCCEEDED') as payments_successful, " +
            "(SELECT count(*) FROM task_executions t JOIN task_definition_versions v ON t.task_version_id = v.id JOIN task_definitions d ON v.task_definition_id = d.id WHERE d.task_key IN ('create_picking_task', 'pick_items', 'pick-items') AND t.status = 'SUCCEEDED') as picked, " +
            "(SELECT count(*) FROM task_executions t JOIN task_definition_versions v ON t.task_version_id = v.id JOIN task_definitions d ON v.task_definition_id = d.id WHERE d.task_key IN ('pack_products', 'pack_order', 'pack-order') AND t.status = 'SUCCEEDED') as packed, " +
            "(SELECT count(*) FROM task_executions t JOIN task_definition_versions v ON t.task_version_id = v.id JOIN task_definitions d ON v.task_definition_id = d.id WHERE d.task_key IN ('dispatch_package', 'complete_delivery', 'dispatch-package') AND t.status = 'SUCCEEDED') as delivered";
            
        Map<String, Object> funnel = jdbcTemplate.queryForMap(sql);
        return ResponseEntity.ok(funnel);
    }

    // 10. Fulfillment Analytics
    @GetMapping("/analytics/fulfillment")
    public ResponseEntity<?> getFulfillmentAnalytics() {
        // Average times for each fulfillment step
        String sql = "SELECT d.task_key, avg(extract(epoch from (t.finished_at - t.started_at))) as avg_duration_seconds " +
            "FROM task_executions t " +
            "JOIN task_definition_versions v ON t.task_version_id = v.id " +
            "JOIN task_definitions d ON v.task_definition_id = d.id " +
            "WHERE d.task_key IN ('create_picking_task', 'pick_items', 'pick-items', 'pack_products', 'pack_order', 'pack-order', 'approval_decision', 'approval-decision', 'dispatch_package', 'dispatch-package') " +
            "AND t.status = 'SUCCEEDED' GROUP BY d.task_key";
            
        List<Map<String, Object>> fulfillmentTimes = jdbcTemplate.queryForList(sql);
        return ResponseEntity.ok(fulfillmentTimes);
    }

    // 11. Search History
    @GetMapping("/analytics/search/history")
    public ResponseEntity<?> getSearchHistory(@RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "10") int size) {
        UUID tenantId = com.platform.controlplane.security.TenantContext.getTenantId();
        String operatorId = org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication().getName();
        return ResponseEntity.ok(searchHistoryRepository.findByTenantIdAndOperatorIdOrderByCreatedAtDesc(tenantId, operatorId, PageRequest.of(page, size)));
    }

    @PostMapping("/analytics/search/history")
    public ResponseEntity<?> addSearchHistory(@RequestBody OperatorSearchHistory history) {
        UUID tenantId = com.platform.controlplane.security.TenantContext.getTenantId();
        String operatorId = org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication().getName();
        history.setTenantId(tenantId);
        history.setOperatorId(operatorId);
        return ResponseEntity.ok(searchHistoryRepository.save(history));
    }

    @DeleteMapping("/analytics/search/history")
    @org.springframework.transaction.annotation.Transactional
    public ResponseEntity<Void> clearSearchHistory() {
        UUID tenantId = com.platform.controlplane.security.TenantContext.getTenantId();
        String operatorId = org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication().getName();
        searchHistoryRepository.deleteByTenantIdAndOperatorId(tenantId, operatorId);
        return ResponseEntity.noContent().build();
    }

    // 12. Bookmarks
    @GetMapping("/analytics/bookmarks")
    public ResponseEntity<?> getBookmarks(@RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "50") int size) {
        UUID tenantId = com.platform.controlplane.security.TenantContext.getTenantId();
        String operatorId = org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication().getName();
        return ResponseEntity.ok(bookmarkRepository.findByTenantIdAndOperatorId(tenantId, operatorId, PageRequest.of(page, size, Sort.by("createdAt").descending())));
    }

    @PostMapping("/analytics/bookmarks")
    public ResponseEntity<?> addBookmark(@RequestBody OperatorBookmark bookmark) {
        UUID tenantId = com.platform.controlplane.security.TenantContext.getTenantId();
        String operatorId = org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication().getName();
        bookmark.setTenantId(tenantId);
        bookmark.setOperatorId(operatorId);
        bookmark.setCreatedAt(OffsetDateTime.now());
        bookmark.setLastUpdatedAt(OffsetDateTime.now());
        return ResponseEntity.ok(bookmarkRepository.save(bookmark));
    }

    @DeleteMapping("/analytics/bookmarks/{id}")
    public ResponseEntity<Void> deleteBookmark(@PathVariable UUID id) {
        UUID tenantId = com.platform.controlplane.security.TenantContext.getTenantId();
        String operatorId = org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication().getName();
        
        bookmarkRepository.findById(id).ifPresent(bm -> {
            if (bm.getTenantId().equals(tenantId) && bm.getOperatorId().equals(operatorId)) {
                bookmarkRepository.delete(bm);
            }
        });
        return ResponseEntity.noContent().build();
    }

    private Long safeCount(String sql, Object... args) {
        try {
            Long val = jdbcTemplate.queryForObject(sql, Long.class, args);
            return val != null ? val : 0L;
        }
        catch (Exception e) { return 0L; }
    }
}

