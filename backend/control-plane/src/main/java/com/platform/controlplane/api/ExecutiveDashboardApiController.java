package com.platform.controlplane.api;

import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.OffsetDateTime;
import java.util.*;

@RestController
@RequestMapping("/api/v1/executive/overview")
@PreAuthorize("hasAnyRole('OPERATOR', 'PLATFORM_ADMIN', 'EXECUTIVE')")
public class ExecutiveDashboardApiController {

    private final JdbcTemplate jdbcTemplate;

    public ExecutiveDashboardApiController(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @GetMapping
    public ResponseEntity<Map<String, Object>> getOverview() {
        Map<String, Object> overview = new HashMap<>();
        OffsetDateTime oneDayAgo = OffsetDateTime.now().minusDays(1);
        OffsetDateTime startOfToday = OffsetDateTime.now().toLocalDate().atStartOfDay().atOffset(oneDayAgo.getOffset());

        // Business KPIs (From workflows)
        long totalOrders = safeCount("SELECT count(*) FROM workflow_executions WHERE business_reference_type = 'ORDER'");
        long ordersToday = safeCount("SELECT count(*) FROM workflow_executions WHERE business_reference_type = 'ORDER' AND started_at > ?", startOfToday);
        long activeCustomers = safeCount("SELECT count(DISTINCT customer_id) FROM workflow_executions WHERE customer_id IS NOT NULL AND started_at > ?", oneDayAgo);

        long ordersProcessing = safeCount("SELECT count(*) FROM workflow_executions WHERE business_reference_type = 'ORDER' AND status = 'RUNNING'");
        long packagesAwaitingApproval = safeCount(
                "SELECT count(*) FROM task_executions te " +
                "JOIN task_definition_versions tdv ON te.task_version_id = tdv.id " +
                "JOIN task_definitions td ON tdv.task_definition_id = td.id " +
                "WHERE td.task_key IN ('approval_decision', 'approval-decision', 'manual_packaging_approval', 'automatic_packaging_approval') " +
                "AND te.status IN ('CREATED', 'QUEUED', 'WAITING_FOR_EVENT', 'RUNNING')");
        long deliveriesInTransit = safeCount(
                "SELECT count(*) FROM task_executions te " +
                "JOIN task_definition_versions tdv ON te.task_version_id = tdv.id " +
                "JOIN task_definitions td ON tdv.task_definition_id = td.id " +
                "WHERE td.task_key IN ('dispatch_package', 'dispatch-package', 'track_delivery') " +
                "AND te.status IN ('RUNNING', 'WAITING_FOR_EVENT')");
        long completedDeliveries = safeCount(
                "SELECT count(*) FROM task_executions te " +
                "JOIN task_definition_versions tdv ON te.task_version_id = tdv.id " +
                "JOIN task_definitions td ON tdv.task_definition_id = td.id " +
                "WHERE td.task_key IN ('complete_delivery', 'dispatch_package', 'dispatch-package') " +
                "AND te.status = 'SUCCEEDED'");

        overview.put("totalOrders", totalOrders);
        overview.put("ordersToday", ordersToday);
        overview.put("activeCustomers", activeCustomers);
        overview.put("ordersProcessing", ordersProcessing);
        overview.put("packagesAwaitingApproval", packagesAwaitingApproval);
        overview.put("deliveriesInTransit", deliveriesInTransit);
        overview.put("completedDeliveries", completedDeliveries);

        // Infrastructure Health
        long activeWorkers = safeCount("SELECT count(*) FROM workers WHERE status IN ('ACTIVE', 'FULL', 'ONLINE')");
        long idleWorkers = safeCount("SELECT count(*) FROM workers WHERE status = 'IDLE'");
        long totalWorkers = safeCount("SELECT count(*) FROM workers");
        overview.put("activeWorkers", activeWorkers);
        overview.put("idleWorkers", idleWorkers);
        overview.put("totalWorkers", totalWorkers);

        // Workflow Performance
        long successWF = safeCount("SELECT count(*) FROM workflow_executions WHERE status = 'SUCCEEDED' AND finished_at > ?", oneDayAgo);
        long failedWF = safeCount("SELECT count(*) FROM workflow_executions WHERE status = 'FAILED' AND finished_at > ?", oneDayAgo);

        long totalWF = successWF + failedWF;
        double successRate = totalWF > 0 ? (double) successWF / totalWF * 100 : 100.0;
        double errorRate = totalWF > 0 ? (double) failedWF / totalWF * 100 : 0.0;
        overview.put("workflowSuccessRate", Math.round(successRate * 10.0) / 10.0);
        overview.put("systemErrorRate", Math.round(errorRate * 10.0) / 10.0);

        return ResponseEntity.ok(overview);
    }

    private long safeCount(String sql, Object... args) {
        try {
            Long count = jdbcTemplate.queryForObject(sql, Long.class, args);
            return count != null ? count : 0L;
        }
        catch (Exception e) { return 0L; }
    }
}
