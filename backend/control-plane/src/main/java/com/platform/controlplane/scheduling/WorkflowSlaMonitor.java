package com.platform.controlplane.scheduling;

import com.platform.controlplane.domain.WorkflowExecution;
import com.platform.controlplane.domain.WorkflowExecution.WorkflowStatus;
import com.platform.controlplane.outbox.OutboxService;
import com.platform.controlplane.repository.WorkflowExecutionRepository;
import com.platform.controlplane.service.DistributedLockService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;

@Component
public class WorkflowSlaMonitor {

    private static final Logger log = LoggerFactory.getLogger(WorkflowSlaMonitor.class);
    
    private final WorkflowExecutionRepository workflowExecutionRepository;
    private final OutboxService outboxService;
    private final DistributedLockService lockService;

    public WorkflowSlaMonitor(WorkflowExecutionRepository workflowExecutionRepository,
                              OutboxService outboxService,
                              DistributedLockService lockService) {
        this.workflowExecutionRepository = workflowExecutionRepository;
        this.outboxService = outboxService;
        this.lockService = lockService;
    }

    @org.springframework.transaction.annotation.Transactional(readOnly = true)
    @Scheduled(fixedDelayString = "${platform.sla-monitor.delayMs:60000}")
    public void monitorSlas() {
        if (!lockService.acquireLock("workflow-sla-monitor", "scheduler", 50)) {
            return;
        }

        try {
            List<WorkflowExecution> runningWorkflows = workflowExecutionRepository.findByStatus(WorkflowStatus.RUNNING);
            OffsetDateTime now = OffsetDateTime.now();

            for (WorkflowExecution exec : runningWorkflows) {
                if (exec.getStartedAt() == null) continue;

                Integer slaSeconds = exec.getWorkflowVersion().getSlaSeconds();
                if (slaSeconds != null && slaSeconds > 0) {
                    OffsetDateTime breachTime = exec.getStartedAt().plusSeconds(slaSeconds);
                    if (now.isAfter(breachTime)) {
                        log.warn("SLA BREACH detected for WorkflowExecution {}", exec.getId());
                        
                        Map<String, Object> alertPayload = Map.of(
                            "executionId", exec.getId(),
                            "workflowKey", exec.getWorkflowVersion().getWorkflowDefinition().getWorkflowKey(),
                            "slaSeconds", slaSeconds,
                            "startedAt", exec.getStartedAt().toString(),
                            "breachedAt", now.toString()
                        );
                        
                        outboxService.writeEvent("WORKFLOW_EXECUTION", exec.getId(), "SLA_BREACH", alertPayload);
                    }
                }
            }
        } catch (Exception e) {
            log.error("Failed to execute SLA monitoring: {}", e.getMessage(), e);
        }
    }
}
