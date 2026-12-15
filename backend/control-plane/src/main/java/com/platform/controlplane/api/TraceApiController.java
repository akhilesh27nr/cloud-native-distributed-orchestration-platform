package com.platform.controlplane.api;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.OffsetDateTime;
import java.util.*;

@RestController
@RequestMapping("/api/v1/intelligence/traces")
@PreAuthorize("hasAnyRole('OPERATOR', 'PLATFORM_ADMIN')")
public class TraceApiController {

    @Autowired
    private org.springframework.jdbc.core.JdbcTemplate jdbcTemplate;

    @Autowired
    private com.platform.controlplane.security.AdmissionController admissionController;

    private final org.springframework.web.client.RestTemplate restTemplate = new org.springframework.web.client.RestTemplate();

    @GetMapping("/{traceId}")
    public ResponseEntity<Map<String, Object>> getTraceDetails(@PathVariable String traceId) {
        UUID tenantId = com.platform.controlplane.security.TenantContext.getTenantId();
        List<Map<String, Object>> spans = new ArrayList<>();
        
        // 1. Fetch from ShopSphere (ecommerce-app)
        try {
            String shopUrl = "http://localhost:3002/api/v1/events/trace/" + traceId;
            org.springframework.http.HttpHeaders headers = new org.springframework.http.HttpHeaders();
            headers.set("X-Tenant-ID", tenantId.toString());
            org.springframework.http.HttpEntity<String> entity = new org.springframework.http.HttpEntity<>(headers);
            ResponseEntity<Map> response = restTemplate.exchange(shopUrl, org.springframework.http.HttpMethod.GET, entity, Map.class);
            if (response.getStatusCode().is2xxSuccessful() && response.getBody() != null) {
                List<Map<String, Object>> events = (List<Map<String, Object>>) response.getBody().get("events");
                if (events != null) {
                    for (Map<String, Object> ev : events) {
                        spans.add(Map.of(
                            "spanId", ev.get("eventId"),
                            "service", "ecommerce-backend",
                            "operationName", "CustomerEvent:" + ev.get("eventType"),
                            "startTime", OffsetDateTime.parse((String) ev.get("timestamp")),
                            "durationMs", 10,
                            "tags", Map.of("source", ev.get("sourceApplication"), "orderId", ev.get("orderId") != null ? ev.get("orderId") : "")
                        ));
                    }
                }
            }
        } catch (Exception e) {
            // Ignore if ShopSphere is unreachable or trace not found there
        }

        // 2. Fetch Workflows from Control Plane
        String wfSql = "SELECT id, status, started_at, finished_at, extract(epoch from (finished_at - started_at)) * 1000 as dur FROM workflow_executions WHERE idempotency_key = ? AND tenant_id = ?";
        List<Map<String, Object>> wfs = jdbcTemplate.queryForList(wfSql, traceId, tenantId);
        for (Map<String, Object> wf : wfs) {
            Number dur = (Number) wf.get("dur");
            spans.add(Map.of(
                "spanId", wf.get("id").toString(),
                "service", "control-plane",
                "operationName", "WorkflowExecution",
                "startTime", wf.get("started_at"),
                "durationMs", dur != null ? dur.longValue() : 0,
                "tags", Map.of("status", wf.get("status"))
            ));
        }

        // 3. Fetch Tasks from Control Plane (we'd ideally link them by workflow execution id)
        if (!wfs.isEmpty()) {
            UUID wfId = (UUID) wfs.get(0).get("id");
            String taskSql = "SELECT t.id, t.status, t.worker_id, t.started_at, t.finished_at, extract(epoch from (t.finished_at - t.started_at)) * 1000 as dur " +
                             "FROM task_executions t " +
                             "JOIN workflow_node_executions n ON t.id = n.latest_task_execution_id " +
                             "WHERE n.workflow_execution_id = ? AND t.tenant_id = ?";
            List<Map<String, Object>> tasks = jdbcTemplate.queryForList(taskSql, wfId, tenantId);
            for (Map<String, Object> t : tasks) {
                Number dur = (Number) t.get("dur");
                spans.add(Map.of(
                    "spanId", t.get("id").toString(),
                    "service", "worker-agent",
                    "operationName", "TaskExecution",
                    "startTime", t.get("started_at") != null ? t.get("started_at") : OffsetDateTime.now(),
                    "durationMs", dur != null ? dur.longValue() : 0,
                    "tags", Map.of("status", t.get("status"), "workerId", t.get("worker_id") != null ? t.get("worker_id") : "")
                ));
            }
        }

        Map<String, Object> resp = new HashMap<>();
        resp.put("traceId", traceId);
        resp.put("spans", spans);
        resp.put("totalDurationMs", spans.stream().mapToLong(s -> ((Number) s.get("durationMs")).longValue()).sum());
        resp.put("rootService", "ecommerce-frontend");
        
        return ResponseEntity.ok(resp);
    }
}
