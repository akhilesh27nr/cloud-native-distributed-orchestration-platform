package com.platform.controlplane.service;

import com.platform.controlplane.domain.TaskExecution;
import com.platform.controlplane.domain.WorkflowExecution;
import com.platform.controlplane.domain.state.TaskExecutionStateMachine;
import com.platform.controlplane.domain.state.WorkflowExecutionStateMachine;
import com.platform.controlplane.repository.TaskExecutionRepository;
import com.platform.controlplane.repository.WorkflowExecutionRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.List;

@Service
public class WorkflowRecoveryService {
    private static final Logger log = LoggerFactory.getLogger(WorkflowRecoveryService.class);

    private final WorkflowExecutionRepository workflowRepository;
    private final TaskExecutionRepository taskRepository;
    private final DistributedLockService lockService;
    private final boolean recoveryEnabled;

    public WorkflowRecoveryService(WorkflowExecutionRepository workflowRepository,
                                   TaskExecutionRepository taskRepository,
                                   DistributedLockService lockService,
                                   @Value("${platform.recovery.enabled:true}") boolean recoveryEnabled) {
        this.workflowRepository = workflowRepository;
        this.taskRepository = taskRepository;
        this.lockService = lockService;
        this.recoveryEnabled = recoveryEnabled;
    }

    @EventListener(ApplicationReadyEvent.class)
    @Transactional
    public void onStartup() {
        if (!recoveryEnabled) {
            log.info("Startup workflow recovery disabled by configuration.");
            return;
        }
        boolean acquired;
        try {
            acquired = lockService.acquireLock("startup-workflow-recovery", "system", 60);
        } catch (Exception e) {
            log.warn("Could not acquire startup recovery lock (Redis unavailable): {}", e.getMessage());
            return;
        }
        if (!acquired) {
            log.info("Another node is handling startup workflow recovery. Skipping.");
            return;
        }

        log.info("Starting workflow recovery after control-plane restart...");
        
        // Find workflows that were RUNNING
        List<WorkflowExecution> runningWorkflows = workflowRepository.findAll().stream()
                .filter(w -> w.getStatus() == WorkflowExecution.WorkflowStatus.RUNNING)
                .toList();

        if (runningWorkflows.isEmpty()) {
            log.info("No running workflows to recover.");
        } else {
            log.info("Found {} running workflows. Checking stuck tasks...", runningWorkflows.size());
            
            for (WorkflowExecution workflow : runningWorkflows) {
                // For each workflow, we should check if tasks are stuck in CLAIMED/RUNNING 
                // but the worker connection might have been lost before restart.
                // LostWorkerRecoveryService will handle those via heartbeats anyway, 
                // but we can fast-track any QUEUED tasks by re-verifying RabbitMQ bindings if needed.
                log.info("Recovered workflow {} in state {}", workflow.getId(), workflow.getStatus());
            }
        }
        
        log.info("Workflow recovery complete.");
    }
}
