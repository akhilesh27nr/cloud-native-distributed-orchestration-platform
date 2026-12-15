package com.platform.controlplane.security;

import com.platform.controlplane.domain.TaskExecution;
import com.platform.controlplane.domain.TenantQuota;
import com.platform.controlplane.domain.TenantUsage;
import com.platform.controlplane.domain.WorkflowExecution;
import com.platform.controlplane.repository.TaskExecutionRepository;
import com.platform.controlplane.repository.TenantQuotaRepository;
import com.platform.controlplane.repository.TenantUsageRepository;
import com.platform.controlplane.repository.WorkflowExecutionRepository;
import com.platform.controlplane.repository.PlatformConfigRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;

@Component
public class AdmissionController {

    private final TenantQuotaRepository tenantQuotaRepository;
    private final TenantUsageRepository tenantUsageRepository;
    private final TaskExecutionRepository taskExecutionRepository;
    private final WorkflowExecutionRepository workflowExecutionRepository;
    private final PlatformConfigRepository platformConfigRepository;

    public AdmissionController(TenantQuotaRepository tenantQuotaRepository,
                               TenantUsageRepository tenantUsageRepository,
                               TaskExecutionRepository taskExecutionRepository,
                               WorkflowExecutionRepository workflowExecutionRepository,
                               PlatformConfigRepository platformConfigRepository) {
        this.tenantQuotaRepository = tenantQuotaRepository;
        this.tenantUsageRepository = tenantUsageRepository;
        this.taskExecutionRepository = taskExecutionRepository;
        this.workflowExecutionRepository = workflowExecutionRepository;
        this.platformConfigRepository = platformConfigRepository;
    }

    public void admitTask(UUID tenantId) {
        checkMaintenanceMode();
        if (tenantId == null) return;
        
        TenantQuota quota = tenantQuotaRepository.findById(tenantId).orElseGet(() -> new TenantQuota(tenantId));
        
        long currentQueued = taskExecutionRepository.countByTenantIdAndStatus(tenantId, TaskExecution.TaskStatus.QUEUED);
        long currentRunning = taskExecutionRepository.countByTenantIdAndStatus(tenantId, TaskExecution.TaskStatus.RUNNING);
        
        if (currentQueued >= quota.getMaxQueuedExecutions() || currentRunning >= quota.getMaxRunningExecutions()) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Queue depth or running limits reached for tenant");
        }
        
        String usageWindow = java.time.OffsetDateTime.now().getYear() + "-" + java.time.OffsetDateTime.now().getMonthValue();
        com.platform.controlplane.domain.TenantUsageId usageId = new com.platform.controlplane.domain.TenantUsageId(tenantId, usageWindow);
        TenantUsage usage = tenantUsageRepository.findById(usageId).orElse(new TenantUsage(tenantId, usageWindow));
        usage.setQueuedHighWatermark(Math.max(usage.getQueuedHighWatermark(), (int) currentQueued + 1));
        usage.setRunningHighWatermark(Math.max(usage.getRunningHighWatermark(), (int) currentRunning));
        usage.setSubmissions(usage.getSubmissions() + 1);
        tenantUsageRepository.save(usage);
    }

    public void admitWorkflow(UUID tenantId) {
        checkMaintenanceMode();
        if (tenantId == null) return;
        
        TenantQuota quota = tenantQuotaRepository.findById(tenantId).orElseGet(() -> new TenantQuota(tenantId));
        
        long currentRunning = workflowExecutionRepository.countByTenantIdAndStatus(tenantId, WorkflowExecution.WorkflowStatus.RUNNING);
        long currentCreated = workflowExecutionRepository.countByTenantIdAndStatus(tenantId, WorkflowExecution.WorkflowStatus.CREATED);
        
        if (currentCreated >= quota.getMaxQueuedExecutions() || currentRunning >= quota.getMaxRunningExecutions()) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Queue depth or running limits reached for tenant");
        }
        
        String usageWindow = java.time.OffsetDateTime.now().getYear() + "-" + java.time.OffsetDateTime.now().getMonthValue();
        com.platform.controlplane.domain.TenantUsageId usageId = new com.platform.controlplane.domain.TenantUsageId(tenantId, usageWindow);
        TenantUsage usage = tenantUsageRepository.findById(usageId).orElse(new TenantUsage(tenantId, usageWindow));
        usage.setQueuedHighWatermark(Math.max(usage.getQueuedHighWatermark(), (int) currentCreated + 1));
        usage.setSubmissions(usage.getSubmissions() + 1);
        tenantUsageRepository.save(usage);
    }

    private void checkMaintenanceMode() {
        platformConfigRepository.findByConfigKey("MAINTENANCE_MODE_ENABLED").ifPresent(config -> {
            if ("true".equalsIgnoreCase(config.getConfigValue())) {
                throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Platform is currently in Maintenance Mode. New executions are rejected.");
            }
        });
    }
}
