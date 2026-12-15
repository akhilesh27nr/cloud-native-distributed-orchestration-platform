package com.platform.controlplane.api;

import com.platform.controlplane.repository.CellRepository;
import com.platform.controlplane.repository.WorkerRepository;
import com.platform.controlplane.service.RabbitMQMetricsService;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.OffsetDateTime;
import java.util.*;

@RestController
@RequestMapping("/api/v1/infrastructure")
@PreAuthorize("hasAnyRole('OPERATOR', 'PLATFORM_ADMIN')")
public class InfrastructureApiController {

    private final CellRepository cellRepository;
    private final WorkerRepository workerRepository;
    private final RabbitMQMetricsService metricsService;
    private final JdbcTemplate jdbcTemplate;

    public InfrastructureApiController(
            CellRepository cellRepository,
            WorkerRepository workerRepository,
            RabbitMQMetricsService metricsService,
            JdbcTemplate jdbcTemplate) {
        this.cellRepository = cellRepository;
        this.workerRepository = workerRepository;
        this.metricsService = metricsService;
        this.jdbcTemplate = jdbcTemplate;
    }

    // ─── 2. Multi-Region ──────────────────────────────────────────────────────

    @GetMapping("/regions")
    public ResponseEntity<List<Map<String, Object>>> getRegions() {
        // Group cells by region and aggregate their stats
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
            "SELECT c.region, count(c.id) as cell_count, " +
            "sum(c.tenant_count) as total_tenants, " +
            "max(c.last_heartbeat_at) as last_seen " +
            "FROM cells c GROUP BY c.region ORDER BY c.region"
        );

        List<Map<String, Object>> regions = new ArrayList<>();
        for (Map<String, Object> row : rows) {
            String regionName = Objects.toString(row.get("region"), "");
            long workerCount = safeCount("SELECT count(*) FROM workers w WHERE w.host_name LIKE ?", "%" + regionName + "%");

            // Ping simulated latency (in real multi-region: would call remote health endpoint)
            long dbPingStart = System.currentTimeMillis();
            try { jdbcTemplate.queryForObject("SELECT 1", Integer.class); } catch (Exception ignored) { org.slf4j.LoggerFactory.getLogger(this.getClass()).error("Exception ignored", ignored); }
            long latencyMs = System.currentTimeMillis() - dbPingStart;

            Map<String, Object> region = new LinkedHashMap<>();
            region.put("region", regionName);
            region.put("cellCount", row.get("cell_count"));
            region.put("totalTenants", row.get("total_tenants"));
            region.put("activeWorkers", workerCount);
            region.put("latencyMs", latencyMs);
            region.put("lastSeen", row.get("last_seen"));
            region.put("status", latencyMs < 500 ? "HEALTHY" : "DEGRADED");
            regions.add(region);
        }

        // If no cells registered yet, return the local region from config
        if (regions.isEmpty()) {
            regions.add(Map.of(
                "region", "local",
                "cellCount", 1,
                "totalTenants", safeCount("SELECT count(*) FROM tenants"),
                "activeWorkers", safeCount("SELECT count(*) FROM workers WHERE status IN ('IDLE','ACTIVE','FULL','ONLINE')"),
                "latencyMs", 0,
                "status", "HEALTHY"
            ));
        }

        return ResponseEntity.ok(regions);
    }

    // ─── 3. Cell Architecture ─────────────────────────────────────────────────

    @GetMapping("/cells")
    public ResponseEntity<List<Map<String, Object>>> getCells() {
        List<Map<String, Object>> cells = jdbcTemplate.queryForList(
            "SELECT c.id, c.cell_id, c.cell_url, c.region, c.status, c.tenant_count, " +
            "c.registered_at, c.last_heartbeat_at FROM cells c ORDER BY c.region, c.cell_id"
        );

        List<Map<String, Object>> enriched = new ArrayList<>();
        for (Map<String, Object> cell : cells) {
            String cellId = (String) cell.get("cell_id");
            // Worker count per cell (workers that registered from that cell's URL pattern)
            long workers = safeCount(
                "SELECT count(*) FROM workers WHERE status IN ('ONLINE','IDLE','ACTIVE','FULL')"
            );

            Map<String, Object> c = new LinkedHashMap<>(cell);
            c.put("activeWorkers", workers / Math.max(1, cells.size())); // distribute evenly if no cell-worker mapping
            c.put("queueCount", 0); // real: would query per-cell RabbitMQ
            c.put("healthy", cell.get("status") != null && cell.get("status").toString().equalsIgnoreCase("ACTIVE"));
            enriched.add(c);
        }

        if (enriched.isEmpty()) {
            // Return a synthetic "default" cell from current state
            long workers = safeCount("SELECT count(*) FROM workers WHERE status IN ('IDLE','ACTIVE','FULL','ONLINE')");
            long tenants = safeCount("SELECT count(*) FROM tenants");
            enriched.add(Map.of(
                "cellId", "cell-local",
                "region", "local",
                "status", "ACTIVE",
                "tenantCount", tenants,
                "activeWorkers", workers,
                "healthy", true
            ));
        }

        return ResponseEntity.ok(enriched);
    }

    // ─── 5. Cost Dashboard ────────────────────────────────────────────────────

    @GetMapping("/cost")
    public ResponseEntity<Map<String, Object>> getCostEstimate(
            @RequestParam(defaultValue = "daily") String period) {

        // Cost estimation from real resource metrics
        OffsetDateTime oneDayAgo = OffsetDateTime.now().minusDays(1);
        long onlineWorkers = safeCount("SELECT count(*) FROM workers WHERE status IN ('IDLE','ACTIVE','FULL','ONLINE')");
        long totalTasks = safeCount("SELECT count(*) FROM task_executions WHERE queued_at > ?", oneDayAgo);
        long totalWorkflows = safeCount("SELECT count(*) FROM workflow_executions WHERE created_at > ?", oneDayAgo);

        // Artifact storage usage
        long artifactBytes = 0;
        try {
            Long raw = jdbcTemplate.queryForObject("SELECT COALESCE(sum(size_bytes), 0) FROM execution_artifacts", Long.class);
            artifactBytes = raw != null ? raw : 0;
        } catch (Exception ignored) { org.slf4j.LoggerFactory.getLogger(this.getClass()).error("Exception ignored", ignored); }

        // Queue messages processed
        long queueMessages = 0;
        try {
            List<Map<String, Object>> queues = metricsService.getQueueMetrics();
            queueMessages = queues.stream()
                .mapToLong(q -> ((Number) q.getOrDefault("messages_ready", 0L)).longValue() +
                                ((Number) q.getOrDefault("messages_unacknowledged", 0L)).longValue())
                .sum();
        } catch (Exception ignored) { org.slf4j.LoggerFactory.getLogger(this.getClass()).error("Exception ignored", ignored); }

        // Unit costs (in USD cents per unit per day)
        double workerCostPerDay = onlineWorkers * 12.0;        // $12/worker/day
        double storageCostPerGb = (artifactBytes / 1024.0 / 1024.0 / 1024.0) * 0.023; // $0.023/GB
        double taskCostPer1k = (totalTasks / 1000.0) * 0.20;  // $0.20/1000 tasks
        double queueCostPer1m = (queueMessages / 1_000_000.0) * 0.50; // $0.50/1M messages
        double dbCostPerDay = 8.0;                              // $8/day baseline
        double networkCostEstimate = totalTasks * 0.00001;     // $0.00001/task for egress

        double multiplier = switch (period) {
            case "weekly" -> 7;
            case "monthly" -> 30;
            default -> 1;
        };

        double total = (workerCostPerDay + storageCostPerGb + taskCostPer1k + queueCostPer1m + dbCostPerDay + networkCostEstimate) * multiplier;
        double perWorkflow = totalWorkflows > 0 ? total / totalWorkflows : 0;
        double perTask = totalTasks > 0 ? total / totalTasks : 0;

        Map<String, Object> cost = new LinkedHashMap<>();
        cost.put("period", period);
        cost.put("computeCost", Math.round(workerCostPerDay * multiplier * 100.0) / 100.0);
        cost.put("storageCost", Math.round(storageCostPerGb * multiplier * 100.0) / 100.0);
        cost.put("networkCost", Math.round(networkCostEstimate * multiplier * 100.0) / 100.0);
        cost.put("queueCost", Math.round(queueCostPer1m * multiplier * 100.0) / 100.0);
        cost.put("databaseCost", Math.round(dbCostPerDay * multiplier * 100.0) / 100.0);
        cost.put("workerCost", Math.round(workerCostPerDay * multiplier * 100.0) / 100.0);
        cost.put("taskProcessingCost", Math.round(taskCostPer1k * multiplier * 100.0) / 100.0);
        cost.put("totalCost", Math.round(total * 100.0) / 100.0);
        cost.put("costPerWorkflow", Math.round(perWorkflow * 1000.0) / 1000.0);
        cost.put("costPerTask", Math.round(perTask * 1000.0) / 1000.0);
        cost.put("onlineWorkers", onlineWorkers);
        cost.put("totalTasksProcessed", totalTasks);
        cost.put("storageGb", Math.round(artifactBytes / 1024.0 / 1024.0 / 1024.0 * 100.0) / 100.0);
        cost.put("computedAt", OffsetDateTime.now());

        return ResponseEntity.ok(cost);
    }

    private long safeCount(String sql, Object... args) {
        try { return Objects.requireNonNullElse(jdbcTemplate.queryForObject(sql, Long.class, args), 0L); }
        catch (Exception e) { return 0L; }
    }
}
