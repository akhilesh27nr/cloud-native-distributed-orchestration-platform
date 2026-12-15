package com.platform.controlplane.orchestrator;

import com.platform.controlplane.domain.*;
import com.platform.controlplane.domain.state.TaskExecutionStateMachine;
import com.platform.controlplane.outbox.OutboxService;
import com.platform.controlplane.repository.TaskExecutionRepository;
import com.platform.controlplane.repository.WorkerExecutionLeaseRepository;
import com.platform.eventcontracts.TaskDispatchMessage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
public class LostWorkerReaper {
    private static final Logger log = LoggerFactory.getLogger(LostWorkerReaper.class);

    private final TaskExecutionRepository taskExecutionRepository;
    private final WorkerExecutionLeaseRepository leaseRepository;
    private final TaskExecutionStateMachine taskStateMachine;
    private final WorkflowOrchestrator workflowOrchestrator;
    private final OutboxService outboxService;

    public LostWorkerReaper(TaskExecutionRepository taskExecutionRepository,
                             WorkerExecutionLeaseRepository leaseRepository,
                             TaskExecutionStateMachine taskStateMachine,
                             WorkflowOrchestrator workflowOrchestrator,
                             OutboxService outboxService) {
        this.taskExecutionRepository = taskExecutionRepository;
        this.leaseRepository = leaseRepository;
        this.taskStateMachine = taskStateMachine;
        this.workflowOrchestrator = workflowOrchestrator;
        this.outboxService = outboxService;
    }

    @Scheduled(fixedDelayString = "${platform.lease.reaper-interval-ms:30000}")
    @Transactional
    public void reapExpiredLeases() {
        OffsetDateTime now = OffsetDateTime.now();
        List<TaskExecution> activeExecutions = taskExecutionRepository.findByStatusInAndLeaseExpiresAtBefore(
                List.of(TaskExecution.TaskStatus.CLAIMED, TaskExecution.TaskStatus.RUNNING),
                now
        );

        if (activeExecutions.isEmpty()) {
            return;
        }

        log.warn("Found {} executions with expired leases. Reaper recovering...", activeExecutions.size());

        for (TaskExecution exec : activeExecutions) {
            try {
                UUID executionId = exec.getId();
                log.warn("Reaping execution ID {} (Worker ID: {}) due to lease expiration", executionId, exec.getWorkerId());

                // Remove lease lock
                leaseRepository.deleteById(executionId);

                // Transition status to LOST
                taskStateMachine.transitionTo(
                        exec,
                        TaskExecution.TaskStatus.LOST,
                        "SYSTEM",
                        "reaper",
                        "Lease Expired",
                        "Worker lease expired at " + exec.getLeaseExpiresAt()
                );

                // Handle retry policy
                TaskDefinitionVersion ver = exec.getTaskVersion();
                if (exec.getAttemptNumber() < ver.getMaxRetries()) {
                    log.info("Scheduling retry attempt {} for task definition version {}", exec.getAttemptNumber() + 1, ver.getId());

                    // Create new task attempt
                    TaskExecution retryAttempt = new TaskExecution(
                            exec.getNamespace(),
                            ver,
                            exec.getTriggerType(),
                            exec.getRequestedBy(),
                            exec.getInputPayload()
                    );
                    retryAttempt.setWorkflowExecution(exec.getWorkflowExecution());
                    retryAttempt.setWorkflowNodeExecution(exec.getWorkflowNodeExecution());
                    retryAttempt.setAttemptNumber(exec.getAttemptNumber() + 1);
                    retryAttempt.setRootExecutionId(exec.getRootExecutionId() != null ? exec.getRootExecutionId() : exec.getId());
                    retryAttempt.setParentExecutionId(exec.getId());
                    retryAttempt.setStatus(TaskExecution.TaskStatus.QUEUED);
                    
                    retryAttempt = taskExecutionRepository.save(retryAttempt);

                    // If part of workflow, link it
                    if (exec.getWorkflowNodeExecution() != null) {
                        WorkflowNodeExecution nodeExec = exec.getWorkflowNodeExecution();
                        nodeExec.setLatestTaskExecution(retryAttempt);
                    }

                    // Publish dispatch message
                    TaskDispatchMessage msg = new TaskDispatchMessage(
                            retryAttempt.getId(),
                            retryAttempt.getTenantId(),
                            ver.getTaskDefinition().getTaskKey(),
                            ver.getVersionNumber(),
                            retryAttempt.getAttemptNumber(),
                            ver.getQueueKey()
                    );
                    outboxService.writeEvent("TASK_EXECUTION", retryAttempt.getId(), "TASK_DISPATCH", msg);

                } else {
                    log.error("Execution attempt limit reached ({}/{}) for task execution {}. Leaving as LOST.",
                            exec.getAttemptNumber(), ver.getMaxRetries(), executionId);

                    // Report failure back to workflow if applicable
                    if (exec.getWorkflowExecution() != null) {
                        workflowOrchestrator.handleTaskCompleted(exec.getId());
                    }
                }

            } catch (Exception e) {
                log.error("Failed to reap task execution {}: {}", exec.getId(), e.getMessage(), e);
            }
        }
    }
}
