package com.platform.controlplane.scheduling;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.platform.controlplane.domain.*;
import com.platform.controlplane.domain.state.TaskExecutionStateMachine;
import com.platform.controlplane.domain.WorkflowExecution.WorkflowStatus;
import com.platform.controlplane.outbox.OutboxService;
import com.platform.controlplane.orchestrator.WorkflowOrchestrator;
import com.platform.controlplane.repository.*;
import com.platform.controlplane.service.DistributedLockService;
import com.platform.eventcontracts.TaskDispatchMessage;
import org.quartz.Job;
import org.quartz.JobDataMap;
import org.quartz.JobExecutionContext;
import org.quartz.JobExecutionException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.UUID;

@Component
public class PlatformTriggerJob implements Job {
    private static final Logger log = LoggerFactory.getLogger(PlatformTriggerJob.class);

    @Autowired
    private NamespaceRepository namespaceRepository;

    @Autowired
    private TaskDefinitionRepository taskDefinitionRepository;

    @Autowired
    private TaskExecutionRepository taskExecutionRepository;

    @Autowired
    private TaskExecutionStateMachine taskStateMachine;

    @Autowired
    private WorkflowDefinitionRepository workflowDefinitionRepository;

    @Autowired
    private WorkflowExecutionRepository workflowExecutionRepository;

    @Autowired
    private WorkflowOrchestrator workflowOrchestrator;

    @Autowired
    private OutboxService outboxService;

    @Autowired
    private DistributedLockService distributedLockService;

    @Override
    @Transactional
    public void execute(JobExecutionContext context) throws JobExecutionException {
        String lockKey = "job:" + context.getJobDetail().getKey().getName() + ":" + context.getFireTime().getTime();
        boolean acquired = distributedLockService.acquireLock(lockKey, "scheduler", 60);
        if (!acquired) {
            log.debug("Job already executed by another node: {}", lockKey);
            return;
        }

        JobDataMap dataMap = context.getMergedJobDataMap();
        String targetType = dataMap.getString("targetType");
        UUID targetId = UUID.fromString(dataMap.getString("targetId"));
        UUID namespaceId = UUID.fromString(dataMap.getString("namespaceId"));
        String inputPayload = dataMap.getString("inputPayload");

        log.info("Quartz scheduled trigger firing for type: {}, ID: {}", targetType, targetId);

        Namespace ns = namespaceRepository.findById(namespaceId).orElse(null);
        if (ns == null || !ns.isEnabled()) {
            log.error("Namespace {} is missing or disabled. Cannot execute schedule.", namespaceId);
            return;
        }

        try {
            if ("TASK".equalsIgnoreCase(targetType)) {
                triggerTask(ns, targetId, inputPayload);
            } else if ("WORKFLOW".equalsIgnoreCase(targetType)) {
                triggerWorkflow(ns, targetId, inputPayload);
            } else {
                log.error("Invalid target type in schedule trigger: {}", targetType);
            }
        } catch (Exception e) {
            log.error("Failed to execute scheduled run: {}", e.getMessage(), e);
            throw new JobExecutionException(e);
        }
    }

    private void triggerTask(Namespace ns, UUID taskDefId, String inputPayload) {
        TaskDefinition def = taskDefinitionRepository.findById(taskDefId).orElse(null);
        if (def == null || !def.isEnabled() || def.isArchived()) {
            log.error("Task definition {} is missing, disabled, or archived.", taskDefId);
            return;
        }

        TaskDefinitionVersion ver = def.getCurrentVersion();
        if (ver == null || !ver.isPublished()) {
            log.error("Task definition {} does not have a published active version.", taskDefId);
            return;
        }

        // Create TaskExecution
        TaskExecution exec = new TaskExecution(ns, ver, "SCHEDULED", "scheduler", inputPayload);
        exec = taskExecutionRepository.save(exec);

        // Write to Outbox
        TaskDispatchMessage msg = new TaskDispatchMessage(
                exec.getId(),
                exec.getTenantId(),
                def.getTaskKey(),
                ver.getVersionNumber(),
                exec.getAttemptNumber(),
                ver.getQueueKey()
        );
        outboxService.writeEvent("TASK_EXECUTION", exec.getId(), "TASK_DISPATCH", msg);
        log.info("Scheduled task execution {} triggered and outboxed.", exec.getId());
    }

    private void triggerWorkflow(Namespace ns, UUID workflowDefId, String inputPayload) {
        WorkflowDefinition def = workflowDefinitionRepository.findById(workflowDefId).orElse(null);
        if (def == null || !def.isEnabled() || def.isArchived()) {
            log.error("Workflow definition {} is missing, disabled, or archived.", workflowDefId);
            return;
        }

        WorkflowDefinitionVersion ver = def.getCurrentVersion();
        if (ver == null || !ver.isPublished()) {
            log.error("Workflow definition {} does not have a published active version.", workflowDefId);
            return;
        }

        // Create WorkflowExecution
        WorkflowExecution exec = new WorkflowExecution();
        exec.setNamespace(ns);
        exec.setWorkflowVersion(ver);
        exec.setTriggerType(WorkflowExecution.TriggerType.SCHEDULED);
        exec.setRequestedBy("scheduler");
        exec.setInputPayload(inputPayload);
        exec.setStatus(WorkflowStatus.CREATED);
        
        exec = workflowExecutionRepository.save(exec);

        // Start workflow run via orchestrator
        workflowOrchestrator.startWorkflow(exec);
        log.info("Scheduled workflow execution {} triggered and started.", exec.getId());
    }
}
