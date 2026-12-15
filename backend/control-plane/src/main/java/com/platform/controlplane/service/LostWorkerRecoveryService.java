package com.platform.controlplane.service;

import com.platform.controlplane.domain.TaskExecution;
import com.platform.controlplane.domain.Worker;
import com.platform.controlplane.domain.WorkerExecutionLease;
import com.platform.controlplane.domain.state.TaskExecutionStateMachine;
import com.platform.controlplane.orchestrator.WorkflowOrchestrator;
import com.platform.controlplane.repository.TaskExecutionRepository;
import com.platform.controlplane.repository.WorkerExecutionLeaseRepository;
import com.platform.controlplane.repository.WorkerRepository;
import com.platform.controlplane.service.DistributedLockService;
import com.platform.controlplane.outbox.OutboxService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@Service
public class LostWorkerRecoveryService {
    private static final Logger log = LoggerFactory.getLogger(LostWorkerRecoveryService.class);

    private final WorkerRepository workerRepository;
    private final WorkerExecutionLeaseRepository leaseRepository;
    private final TaskExecutionRepository taskExecutionRepository;
    private final TaskExecutionStateMachine taskStateMachine;
    private final WorkflowOrchestrator workflowOrchestrator;
    private final OutboxService outboxService;
    private final DistributedLockService distributedLockService;

    @Value("${platform.worker.heartbeat-timeout-ms:30000}")
    private long heartbeatTimeoutMs;

    public LostWorkerRecoveryService(WorkerRepository workerRepository,
                                     WorkerExecutionLeaseRepository leaseRepository,
                                     TaskExecutionRepository taskExecutionRepository,
                                     TaskExecutionStateMachine taskStateMachine,
                                     WorkflowOrchestrator workflowOrchestrator,
                                     OutboxService outboxService,
                                     DistributedLockService distributedLockService) {
        this.workerRepository = workerRepository;
        this.leaseRepository = leaseRepository;
        this.taskExecutionRepository = taskExecutionRepository;
        this.taskStateMachine = taskStateMachine;
        this.workflowOrchestrator = workflowOrchestrator;
        this.outboxService = outboxService;
        this.distributedLockService = distributedLockService;
    }

    @Scheduled(fixedDelayString = "${platform.worker.heartbeat-timeout-ms:30000}")
    @Transactional
    public void recoverLostWorkers() {
        boolean acquired = distributedLockService.acquireLock("lost-worker-recovery", "scheduler", 30);
        if (!acquired) {
            log.debug("Lost worker recovery already running on another node");
            return;
        }

        OffsetDateTime timeoutThreshold = OffsetDateTime.now().minusSeconds(heartbeatTimeoutMs / 1000);

        List<Worker> activeWorkers = workerRepository.findAll();
        
        for (Worker worker : activeWorkers) {
            if ((worker.getStatus() == Worker.WorkerStatus.IDLE || 
                 worker.getStatus() == Worker.WorkerStatus.ACTIVE || 
                 worker.getStatus() == Worker.WorkerStatus.FULL || 
                 worker.getStatus() == Worker.WorkerStatus.DRAINING) && 
                worker.getLastHeartbeatAt() != null && 
                worker.getLastHeartbeatAt().isBefore(timeoutThreshold)) {
                
                log.warn("Worker {} has not sent a heartbeat since {}. Marking as LOST and recovering tasks.", worker.getId(), worker.getLastHeartbeatAt());
                
                worker.setStatus(Worker.WorkerStatus.LOST);
                worker.setActiveExecutionCount(0);
                workerRepository.save(worker);
                
                outboxService.writeEvent("WORKER", worker.getId(), "WORKER_LOST", java.util.Map.of("workerKey", worker.getWorkerKey(), "reason", "heartbeat_timeout"));
                
                // Find all active leases for this worker
                List<WorkerExecutionLease> leases = leaseRepository.findByWorkerId(worker.getId());
                for (WorkerExecutionLease lease : leases) {
                    UUID executionId = lease.getTaskExecutionId();
                    
                    leaseRepository.delete(lease);
                    
                    taskExecutionRepository.findById(executionId).ifPresent(exec -> {
                        if (exec.getStatus() == TaskExecution.TaskStatus.RUNNING || exec.getStatus() == TaskExecution.TaskStatus.CLAIMED) {
                            exec.setFailureCode("WORKER_LOST");
                            exec.setFailureMessage("Worker connection lost during execution");
                            exec.setFailureCategory("INFRASTRUCTURE");
                            exec.setRetryable(true);
                            exec.setFinishedAt(OffsetDateTime.now());
                            
                            taskStateMachine.transitionTo(exec, TaskExecution.TaskStatus.FAILED, "SYSTEM", "orchestrator", "Lost worker recovery", null);
                            
                            if (exec.getWorkflowExecution() != null) {
                                workflowOrchestrator.handleTaskCompleted(executionId);
                            }
                        }
                    });
                }
            }
        }
    }

    @Scheduled(fixedDelayString = "${platform.worker.lease-timeout-ms:15000}")
    @Transactional
    public void recoverExpiredLeases() {
        boolean acquired = distributedLockService.acquireLock("expired-lease-recovery", "scheduler", 15);
        if (!acquired) {
            return;
        }

        OffsetDateTime now = OffsetDateTime.now();
        List<WorkerExecutionLease> expiredLeases = leaseRepository.findByExpiresAtBefore(now);
        for (WorkerExecutionLease lease : expiredLeases) {
            UUID executionId = lease.getTaskExecutionId();
            log.warn("Lease for task execution {} expired at {}. Marking task as FAILED.", executionId, lease.getExpiresAt());
            
            leaseRepository.delete(lease);
            
            taskExecutionRepository.findById(executionId).ifPresent(exec -> {
                if (exec.getStatus() == TaskExecution.TaskStatus.RUNNING || exec.getStatus() == TaskExecution.TaskStatus.CLAIMED) {
                    exec.setFailureCode("LEASE_EXPIRED");
                    exec.setFailureMessage("Task lease expired without renewal");
                    exec.setFailureCategory("INFRASTRUCTURE");
                    exec.setRetryable(true);
                    exec.setFinishedAt(OffsetDateTime.now());
                    
                    taskStateMachine.transitionTo(exec, TaskExecution.TaskStatus.FAILED, "SYSTEM", "orchestrator", "Expired lease recovery", null);
                    
                    if (exec.getWorkflowExecution() != null) {
                        workflowOrchestrator.handleTaskCompleted(executionId);
                    }
                }
            });
        }
    }
}
