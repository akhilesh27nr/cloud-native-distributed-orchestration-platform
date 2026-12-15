package com.platform.controlplane.api;

import com.platform.controlplane.domain.AutoScalingEvent;
import com.platform.controlplane.domain.AutoScalingPolicy;
import com.platform.controlplane.repository.AutoScalingEventRepository;
import com.platform.controlplane.repository.AutoScalingPolicyRepository;
import com.platform.controlplane.repository.WorkerRepository;
import com.platform.controlplane.service.RabbitMQMetricsService;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.OffsetDateTime;
import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/v1/scaling")
@PreAuthorize("hasAnyRole('OPERATOR', 'PLATFORM_ADMIN')")
public class ScalingApiController {

    private final AutoScalingPolicyRepository policyRepository;
    private final AutoScalingEventRepository eventRepository;
    private final WorkerRepository workerRepository;
    private final RabbitMQMetricsService metricsService;
    private final JdbcTemplate jdbcTemplate;

    public ScalingApiController(
            AutoScalingPolicyRepository policyRepository,
            AutoScalingEventRepository eventRepository,
            WorkerRepository workerRepository,
            RabbitMQMetricsService metricsService,
            JdbcTemplate jdbcTemplate) {
        this.policyRepository = policyRepository;
        this.eventRepository = eventRepository;
        this.workerRepository = workerRepository;
        this.metricsService = metricsService;
        this.jdbcTemplate = jdbcTemplate;
    }

    // ─── Auto-Scaling Policies ────────────────────────────────────────────────

    @GetMapping("/policies")
    public List<AutoScalingPolicy> getPolicies() {
        return policyRepository.findAll();
    }

    @PostMapping("/policies")
    public ResponseEntity<AutoScalingPolicy> createPolicy(@RequestBody AutoScalingPolicy policy) {
        return ResponseEntity.ok(policyRepository.save(policy));
    }

    @PutMapping("/policies/{id}")
    public ResponseEntity<AutoScalingPolicy> updatePolicy(@PathVariable UUID id, @RequestBody AutoScalingPolicy updates) {
        return policyRepository.findById(id).map(p -> {
            p.setName(updates.getName());
            p.setDescription(updates.getDescription());
            p.setMinWorkers(updates.getMinWorkers());
            p.setMaxWorkers(updates.getMaxWorkers());
            p.setScaleOutQueueDepthThreshold(updates.getScaleOutQueueDepthThreshold());
            p.setScaleInQueueDepthThreshold(updates.getScaleInQueueDepthThreshold());
            p.setScaleOutUtilizationThreshold(updates.getScaleOutUtilizationThreshold());
            p.setScaleInUtilizationThreshold(updates.getScaleInUtilizationThreshold());
            p.setCooldownSeconds(updates.getCooldownSeconds());
            p.setEnabled(updates.isEnabled());
            return ResponseEntity.ok(policyRepository.save(p));
        }).orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/policies/{id}")
    public ResponseEntity<Void> deletePolicy(@PathVariable UUID id) {
        if (!policyRepository.existsById(id)) return ResponseEntity.notFound().build();
        policyRepository.deleteById(id);
        return ResponseEntity.noContent().build();
    }

    // ─── Scaling Status (real metrics) ────────────────────────────────────────

    @GetMapping("/status")
    public ResponseEntity<Map<String, Object>> getScalingStatus() {
        long onlineWorkers = safeCount("SELECT count(*) FROM workers WHERE status IN ('IDLE', 'ACTIVE', 'FULL', 'ONLINE')");
        long totalWorkers = safeCount("SELECT count(*) FROM workers");
        long runningTasks = safeCount("SELECT count(*) FROM task_executions WHERE status = 'RUNNING'");
        long queuedTasks = safeCount("SELECT count(*) FROM task_executions WHERE status = 'QUEUED'");

        // Total queue depth from RabbitMQ
        long totalQueueMessages = 0;
        try {
            List<Map<String, Object>> queues = metricsService.getQueueMetrics();
            totalQueueMessages = queues.stream()
                .mapToLong(q -> ((Number) q.getOrDefault("messages", 0L)).longValue())
                .sum();
        } catch (Exception ignored) { org.slf4j.LoggerFactory.getLogger(this.getClass()).error("Exception ignored", ignored); }

        // Utilization = running / (online * avg concurrency)
        long maxConcurrencyTotal = safeCount("SELECT COALESCE(sum(max_concurrency), 0) FROM workers WHERE status IN ('IDLE', 'ACTIVE', 'FULL', 'ONLINE')");
        double utilization = maxConcurrencyTotal > 0 ? (double) runningTasks / maxConcurrencyTotal * 100 : 0;

        // Average wait time (queued task oldest queued_at age in seconds)
        double avgWaitSeconds = 0;
        try {
            Double raw = jdbcTemplate.queryForObject(
                "SELECT AVG(extract(epoch from (NOW() - queued_at))) FROM task_executions WHERE status = 'QUEUED'",
                Double.class
            );
            avgWaitSeconds = raw != null ? raw : 0;
        } catch (Exception ignored) { org.slf4j.LoggerFactory.getLogger(this.getClass()).error("Exception ignored", ignored); }

        // Scaling recommendation based on default thresholds
        String recommendation = "NO_ACTION";
        int scaleOutThreshold = 100;
        int scaleInThreshold = 10;
        List<AutoScalingPolicy> activePolicies = policyRepository.findByEnabledTrue();
        if (!activePolicies.isEmpty()) {
            scaleOutThreshold = activePolicies.get(0).getScaleOutQueueDepthThreshold();
            scaleInThreshold = activePolicies.get(0).getScaleInQueueDepthThreshold();
        }
        if (totalQueueMessages > scaleOutThreshold) recommendation = "SCALE_OUT";
        else if (totalQueueMessages < scaleInThreshold && onlineWorkers > 1) recommendation = "SCALE_IN";

        Map<String, Object> status = new LinkedHashMap<>();
        status.put("onlineWorkers", onlineWorkers);
        status.put("totalWorkers", totalWorkers);
        status.put("runningTasks", runningTasks);
        status.put("queuedTasks", queuedTasks);
        status.put("queueDepth", totalQueueMessages);
        status.put("utilizationPercent", Math.round(utilization * 10.0) / 10.0);
        status.put("avgQueueWaitSeconds", Math.round(avgWaitSeconds));
        status.put("scalingRecommendation", recommendation);
        status.put("capturedAt", OffsetDateTime.now());

        return ResponseEntity.ok(status);
    }

    // ─── Simulate scaling decision and record event ────────────────────────────

    @PostMapping("/evaluate")
    public ResponseEntity<Map<String, Object>> evaluateAndRecord() {
        Map<String, Object> status = (Map<String, Object>) getScalingStatus().getBody();
        long queueDepth = ((Number) status.get("queueDepth")).longValue();
        double utilization = ((Number) status.get("utilizationPercent")).doubleValue();
        long workersBefore = ((Number) status.get("onlineWorkers")).longValue();
        String recommendation = (String) status.get("scalingRecommendation");

        AutoScalingEvent.ScalingAction action = switch (recommendation) {
            case "SCALE_OUT" -> AutoScalingEvent.ScalingAction.SCALE_OUT;
            case "SCALE_IN" -> AutoScalingEvent.ScalingAction.SCALE_IN;
            default -> AutoScalingEvent.ScalingAction.NO_ACTION;
        };

        long workersAfter = workersBefore;
        String reason = "Queue depth: " + queueDepth + ", utilization: " + utilization + "%";

        if (action == AutoScalingEvent.ScalingAction.SCALE_OUT) {
            workersAfter = workersBefore + 1;
            reason = "Queue depth " + queueDepth + " exceeded scale-out threshold";
        } else if (action == AutoScalingEvent.ScalingAction.SCALE_IN) {
            workersAfter = Math.max(1, workersBefore - 1);
            reason = "Queue depth " + queueDepth + " below scale-in threshold";
        }

        AutoScalingEvent event = new AutoScalingEvent(action, reason, (int) workersBefore, (int) workersAfter, queueDepth, utilization);
        eventRepository.save(event);

        return ResponseEntity.ok(Map.of(
            "action", action.name(),
            "reason", reason,
            "workersBefore", workersBefore,
            "workersAfter", workersAfter,
            "recordedAt", OffsetDateTime.now()
        ));
    }

    // ─── Scaling History ──────────────────────────────────────────────────────

    @GetMapping("/history")
    public ResponseEntity<?> getScalingHistory(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size) {
        return ResponseEntity.ok(eventRepository.findAllByOrderByCreatedAtDesc(PageRequest.of(page, size)));
    }

    // ─── Load Balancing Status ────────────────────────────────────────────────

    @GetMapping("/load-balancing")
    public ResponseEntity<Map<String, Object>> getLoadBalancingStatus() {
        List<Map<String, Object>> workerLoad = jdbcTemplate.queryForList(
            "SELECT w.id, w.instance_name, w.status, w.max_concurrency, w.active_execution_count, " +
            "CASE WHEN w.max_concurrency > 0 THEN (w.active_execution_count * 100 / w.max_concurrency) ELSE 0 END as load_percent, " +
            "w.supported_task_types, w.capabilities, w.host_name " +
            "FROM workers w " +
            "WHERE w.status IN ('ONLINE', 'IDLE', 'ACTIVE', 'FULL') " +
            "ORDER BY load_percent ASC"
        );

        // Compute overall balance score
        double avgLoad = workerLoad.stream()
            .mapToInt(w -> ((Number) w.getOrDefault("load_percent", 0)).intValue())
            .average().orElse(0);

        double maxLoad = workerLoad.stream()
            .mapToInt(w -> ((Number) w.getOrDefault("load_percent", 0)).intValue())
            .max().orElse(0);

        String balanceStatus = maxLoad < 70 ? "BALANCED" : maxLoad < 90 ? "SLIGHTLY_UNBALANCED" : "UNBALANCED";

        // Top 3 balancing decisions
        List<Map<String, Object>> decisions = new ArrayList<>();
        for (int i = 0; i < Math.min(3, workerLoad.size()); i++) {
            Map<String, Object> w = workerLoad.get(i);
            decisions.add(Map.of(
                "workerName", w.getOrDefault("instance_name", "unknown"),
                "decision", "ROUTE_HERE",
                "reason", "Lowest load: " + w.getOrDefault("load_percent", 0) + "%",
                "currentLoad", w.getOrDefault("load_percent", 0)
            ));
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("workers", workerLoad);
        result.put("averageLoad", Math.round(avgLoad * 10.0) / 10.0);
        result.put("maxLoad", maxLoad);
        result.put("balanceStatus", balanceStatus);
        result.put("recentDecisions", decisions);
        result.put("capturedAt", OffsetDateTime.now());

        return ResponseEntity.ok(result);
    }

    private long safeCount(String sql) {
        try { return Objects.requireNonNullElse(jdbcTemplate.queryForObject(sql, Long.class), 0L); }
        catch (Exception e) { return 0L; }
    }
}
