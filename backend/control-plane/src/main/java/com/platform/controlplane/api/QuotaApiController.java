package com.platform.controlplane.api;

import com.platform.controlplane.domain.TenantQuota;
import com.platform.controlplane.repository.TenantQuotaRepository;
import com.platform.controlplane.repository.TaskExecutionRepository;
import com.platform.controlplane.repository.WorkflowExecutionRepository;
import com.platform.controlplane.repository.WorkerRepository;
import com.platform.controlplane.domain.TaskExecution;
import com.platform.controlplane.domain.WorkflowExecution;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.OffsetDateTime;
import java.util.*;

@RestController
@RequestMapping("/api/v1/quotas")
@PreAuthorize("hasAnyRole('OPERATOR', 'PLATFORM_ADMIN')")
public class QuotaApiController {

    private final TenantQuotaRepository quotaRepository;
    private final TaskExecutionRepository taskExecutionRepository;
    private final WorkflowExecutionRepository workflowExecutionRepository;
    private final WorkerRepository workerRepository;
    private final JdbcTemplate jdbcTemplate;

    public QuotaApiController(
            TenantQuotaRepository quotaRepository,
            TaskExecutionRepository taskExecutionRepository,
            WorkflowExecutionRepository workflowExecutionRepository,
            WorkerRepository workerRepository,
            JdbcTemplate jdbcTemplate) {
        this.quotaRepository = quotaRepository;
        this.taskExecutionRepository = taskExecutionRepository;
        this.workflowExecutionRepository = workflowExecutionRepository;
        this.workerRepository = workerRepository;
        this.jdbcTemplate = jdbcTemplate;
    }

    @GetMapping
    public List<Map<String, Object>> getAllQuotas() {
        List<TenantQuota> quotas = quotaRepository.findAll();
        List<Map<String, Object>> result = new ArrayList<>();
        for (TenantQuota q : quotas) {
            result.add(buildQuotaWithUsage(q));
        }
        return result;
    }

    @GetMapping("/{tenantId}")
    public ResponseEntity<Map<String, Object>> getQuotaForTenant(@PathVariable UUID tenantId) {
        TenantQuota quota = quotaRepository.findById(tenantId).orElseGet(() -> new TenantQuota(tenantId));
        return ResponseEntity.ok(buildQuotaWithUsage(quota));
    }

    @PutMapping("/{tenantId}")
    public ResponseEntity<TenantQuota> updateQuota(@PathVariable UUID tenantId, @RequestBody TenantQuota updates) {
        TenantQuota quota = quotaRepository.findById(tenantId).orElseGet(() -> new TenantQuota(tenantId));
        quota.setMaxQueuedExecutions(updates.getMaxQueuedExecutions());
        quota.setMaxRunningExecutions(updates.getMaxRunningExecutions());
        quota.setRequestsPerSecond(updates.getRequestsPerSecond());
        quota.setSubmissionsPerMinute(updates.getSubmissionsPerMinute());
        quota.setMaxSseConnections(updates.getMaxSseConnections());
        quota.setMaxArtifactBytes(updates.getMaxArtifactBytes());
        quota.setMaxLogBytesPerExecution(updates.getMaxLogBytesPerExecution());
        quota.setUpdatedAt(OffsetDateTime.now());
        return ResponseEntity.ok(quotaRepository.save(quota));
    }

    @GetMapping("/summary")
    public ResponseEntity<Map<String, Object>> getPlatformQuotaSummary() {
        long totalTenants = safeCount("SELECT count(*) FROM tenants");
        long tenantsWithQuotas = quotaRepository.count();
        long tenantsAtRunningLimit = 0;
        long tenantsAtQueueLimit = 0;

        List<TenantQuota> quotas = quotaRepository.findAll();
        for (TenantQuota q : quotas) {
            long running = taskExecutionRepository.countByTenantIdAndStatus(q.getTenantId(), TaskExecution.TaskStatus.RUNNING);
            long queued = taskExecutionRepository.countByTenantIdAndStatus(q.getTenantId(), TaskExecution.TaskStatus.QUEUED);
            if (running >= q.getMaxRunningExecutions()) tenantsAtRunningLimit++;
            if (queued >= q.getMaxQueuedExecutions()) tenantsAtQueueLimit++;
        }

        return ResponseEntity.ok(Map.of(
            "totalTenants", totalTenants,
            "tenantsWithExplicitQuotas", tenantsWithQuotas,
            "tenantsAtRunningLimit", tenantsAtRunningLimit,
            "tenantsAtQueueLimit", tenantsAtQueueLimit,
            "computedAt", OffsetDateTime.now()
        ));
    }

    private Map<String, Object> buildQuotaWithUsage(TenantQuota q) {
        UUID tenantId = q.getTenantId();

        long runningTasks = taskExecutionRepository.countByTenantIdAndStatus(tenantId, TaskExecution.TaskStatus.RUNNING);
        long queuedTasks = taskExecutionRepository.countByTenantIdAndStatus(tenantId, TaskExecution.TaskStatus.QUEUED);
        long runningWorkflows = workflowExecutionRepository.countByTenantIdAndStatus(tenantId, WorkflowExecution.WorkflowStatus.RUNNING);

        double runningPct = q.getMaxRunningExecutions() > 0 ? runningTasks * 100.0 / q.getMaxRunningExecutions() : 0;
        double queuedPct = q.getMaxQueuedExecutions() > 0 ? queuedTasks * 100.0 / q.getMaxQueuedExecutions() : 0;

        Map<String, Object> m = new LinkedHashMap<>();
        m.put("tenantId", tenantId);
        m.put("maxRunningExecutions", q.getMaxRunningExecutions());
        m.put("currentRunningTasks", runningTasks);
        m.put("runningUsagePercent", Math.round(runningPct * 10.0) / 10.0);
        m.put("maxQueuedExecutions", q.getMaxQueuedExecutions());
        m.put("currentQueuedTasks", queuedTasks);
        m.put("queuedUsagePercent", Math.round(queuedPct * 10.0) / 10.0);
        m.put("currentRunningWorkflows", runningWorkflows);
        m.put("requestsPerSecond", q.getRequestsPerSecond());
        m.put("submissionsPerMinute", q.getSubmissionsPerMinute());
        m.put("maxSseConnections", q.getMaxSseConnections());
        m.put("maxArtifactBytes", q.getMaxArtifactBytes());
        m.put("maxLogBytesPerExecution", q.getMaxLogBytesPerExecution());
        m.put("warningThreshold", 80.0);
        m.put("hardLimitReached", runningPct >= 100 || queuedPct >= 100);
        m.put("softLimitReached", runningPct >= 80 || queuedPct >= 80);
        m.put("updatedAt", q.getUpdatedAt());
        return m;
    }

    private long safeCount(String sql) {
        try { return Objects.requireNonNullElse(jdbcTemplate.queryForObject(sql, Long.class), 0L); }
        catch (Exception e) { return 0L; }
    }
}
