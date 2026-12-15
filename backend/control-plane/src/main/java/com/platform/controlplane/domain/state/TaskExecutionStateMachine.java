package com.platform.controlplane.domain.state;

import com.platform.controlplane.domain.ExecutionStateHistory;
import com.platform.controlplane.domain.TaskExecution;
import com.platform.controlplane.domain.TaskExecution.TaskStatus;
import com.platform.controlplane.repository.ExecutionStateHistoryRepository;
import com.platform.controlplane.repository.TaskExecutionRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.*;

@Service
public class TaskExecutionStateMachine {
    private static final Logger log = LoggerFactory.getLogger(TaskExecutionStateMachine.class);

    private final TaskExecutionRepository taskExecutionRepository;
    private final ExecutionStateHistoryRepository stateHistoryRepository;

    // Defines valid transitions: source status -> set of allowed target statuses
    private static final Map<TaskStatus, Set<TaskStatus>> VALID_TRANSITIONS = new EnumMap<>(TaskStatus.class);

    static {
        // CREATED
        VALID_TRANSITIONS.put(TaskStatus.CREATED, Set.of(TaskStatus.QUEUED, TaskStatus.DISPATCH_PENDING, TaskStatus.CANCEL_REQUESTED, TaskStatus.FAILED, TaskStatus.CANCELLED, TaskStatus.CLAIMED));
        // QUEUED
        VALID_TRANSITIONS.put(TaskStatus.QUEUED, Set.of(TaskStatus.DISPATCHED, TaskStatus.CLAIMED, TaskStatus.CANCEL_REQUESTED, TaskStatus.CANCELLED, TaskStatus.FAILED));
        // DISPATCH_PENDING
        VALID_TRANSITIONS.put(TaskStatus.DISPATCH_PENDING, Set.of(TaskStatus.DISPATCHED, TaskStatus.CLAIMED, TaskStatus.CANCEL_REQUESTED, TaskStatus.CANCELLED, TaskStatus.FAILED));
        // DISPATCHED
        VALID_TRANSITIONS.put(TaskStatus.DISPATCHED, Set.of(TaskStatus.CLAIMED, TaskStatus.RUNNING, TaskStatus.LOST, TaskStatus.CANCEL_REQUESTED, TaskStatus.CANCELLED, TaskStatus.FAILED));
        // CLAIMED
        VALID_TRANSITIONS.put(TaskStatus.CLAIMED, Set.of(TaskStatus.RUNNING, TaskStatus.LOST, TaskStatus.CANCEL_REQUESTED, TaskStatus.CANCELLED, TaskStatus.FAILED));
        // RUNNING
        VALID_TRANSITIONS.put(TaskStatus.RUNNING, Set.of(TaskStatus.SUCCEEDED, TaskStatus.FAILED, TaskStatus.RETRY_WAIT, TaskStatus.CANCEL_REQUESTED, TaskStatus.TIMED_OUT, TaskStatus.LOST, TaskStatus.CANCELLED, TaskStatus.WAITING_FOR_EVENT));
        // WAITING_FOR_EVENT
        VALID_TRANSITIONS.put(TaskStatus.WAITING_FOR_EVENT, Set.of(TaskStatus.SUCCEEDED, TaskStatus.FAILED, TaskStatus.CANCEL_REQUESTED, TaskStatus.CANCELLED));
        // RETRY_WAIT
        VALID_TRANSITIONS.put(TaskStatus.RETRY_WAIT, Set.of(TaskStatus.QUEUED, TaskStatus.CANCELLED, TaskStatus.FAILED));
        // CANCEL_REQUESTED
        VALID_TRANSITIONS.put(TaskStatus.CANCEL_REQUESTED, Set.of(TaskStatus.CANCELLED, TaskStatus.SUCCEEDED, TaskStatus.FAILED, TaskStatus.TIMED_OUT, TaskStatus.LOST));
        
        // Terminal states have no transitions (except administrator correction, which bypasses normal transitions if audited)
        VALID_TRANSITIONS.put(TaskStatus.SUCCEEDED, Collections.emptySet());
        VALID_TRANSITIONS.put(TaskStatus.FAILED, Collections.emptySet());
        VALID_TRANSITIONS.put(TaskStatus.CANCELLED, Collections.emptySet());
        VALID_TRANSITIONS.put(TaskStatus.TIMED_OUT, Collections.emptySet());
        VALID_TRANSITIONS.put(TaskStatus.LOST, Collections.emptySet());
        VALID_TRANSITIONS.put(TaskStatus.SKIPPED, Collections.emptySet());
    }

    private final org.springframework.data.redis.core.RedisTemplate<String, Object> redisTemplate;

    public TaskExecutionStateMachine(TaskExecutionRepository taskExecutionRepository,
                                     ExecutionStateHistoryRepository stateHistoryRepository,
                                     org.springframework.data.redis.core.RedisTemplate<String, Object> redisTemplate) {
        this.taskExecutionRepository = taskExecutionRepository;
        this.stateHistoryRepository = stateHistoryRepository;
        this.redisTemplate = redisTemplate;
    }

    @Transactional
    public synchronized TaskExecution transitionTo(TaskExecution execution, TaskStatus targetStatus, 
                                                  String actorType, String actorId, String reason, String details) {
        TaskStatus currentStatus = execution.getStatus();

        if (currentStatus == targetStatus) {
            log.info("Task execution {} is already in status {}", execution.getId(), targetStatus);
            return execution;
        }

        if (isTerminalState(currentStatus)) {
            log.warn("Task execution {} is already in terminal state {}, ignoring transition to {}", execution.getId(), currentStatus, targetStatus);
            return execution; // Idempotent return
        }

        Set<TaskStatus> allowed = VALID_TRANSITIONS.get(currentStatus);
        if (allowed == null || !allowed.contains(targetStatus)) {
            throw new IllegalStateException(String.format("Invalid transition for task execution %s: %s -> %s",
                    execution.getId(), currentStatus, targetStatus));
        }

        return applyTransitionAndPersist(execution, currentStatus, targetStatus, actorType, actorId, reason, details);
    }

    @Transactional
    public synchronized TaskExecution retryTransitionTo(TaskExecution execution, String actorType, String actorId,
                                                        String reason, String details) {
        TaskStatus currentStatus = execution.getStatus();
        if (currentStatus != TaskStatus.FAILED && currentStatus != TaskStatus.TIMED_OUT
                && currentStatus != TaskStatus.LOST && currentStatus != TaskStatus.CANCELLED) {
            throw new IllegalStateException(String.format("Cannot retry task execution %s from status %s",
                    execution.getId(), currentStatus));
        }

        execution.setAttemptNumber(execution.getAttemptNumber() + 1);
        execution.setWorkerId(null);
        execution.setLeaseTokenHash(null);
        execution.setLeaseExpiresAt(null);
        execution.setFinishedAt(null);
        execution.setDurationMs(null);
        execution.setFailureMessage(null);
        execution.setFailureCode(null);
        execution.setFailureCategory(null);
        execution.setFailureType(null);
        execution.setExitCode(null);

        return applyTransitionAndPersist(execution, currentStatus, TaskStatus.QUEUED, actorType, actorId, reason, details);
    }

    @Transactional
    public synchronized TaskExecution skipTransitionTo(TaskExecution execution, String actorType, String actorId,
                                                       String reason, String details) {
        TaskStatus currentStatus = execution.getStatus();
        if (currentStatus == TaskStatus.SUCCEEDED || currentStatus == TaskStatus.SKIPPED) {
            return execution;
        }
        if (currentStatus == TaskStatus.CANCELLED) {
            throw new IllegalStateException(String.format("Cannot skip cancelled task execution %s", execution.getId()));
        }

        return applyTransitionAndPersist(execution, currentStatus, TaskStatus.SKIPPED, actorType, actorId, reason, details);
    }

    private TaskExecution applyTransitionAndPersist(TaskExecution execution, TaskStatus currentStatus, TaskStatus targetStatus,
                                                      String actorType, String actorId, String reason, String details) {
        execution.setStatus(targetStatus);

        if (targetStatus == TaskStatus.RUNNING && execution.getStartedAt() == null) {
            execution.setStartedAt(OffsetDateTime.now());
        }

        if (isTerminalState(targetStatus)) {
            execution.setFinishedAt(OffsetDateTime.now());
            if (execution.getStartedAt() != null) {
                execution.setDurationMs(java.time.Duration.between(execution.getStartedAt(), execution.getFinishedAt()).toMillis());
            }
            execution.setLeaseExpiresAt(null);
        }

        TaskExecution saved = taskExecutionRepository.save(execution);

        ExecutionStateHistory history = new ExecutionStateHistory(
                "TASK",
                saved.getId(),
                currentStatus.name(),
                targetStatus.name(),
                actorType,
                actorId,
                reason,
                details,
                UUID.randomUUID().toString()
        );
        stateHistoryRepository.save(history);

        try {
            Map<String, Object> event = new HashMap<>();
            event.put("eventId", UUID.randomUUID().toString());
            event.put("eventType", "TASK_STATUS_UPDATED");
            event.put("taskExecutionId", saved.getId().toString());
            event.put("status", targetStatus.name());
            event.put("timestamp", java.time.Instant.now().toString());

            if (saved.getWorkflowExecution() != null) {
                event.put("workflowExecutionId", saved.getWorkflowExecution().getId().toString());
            }
            if (saved.getWorkflowNodeExecution() != null && saved.getWorkflowNodeExecution().getWorkflowNode() != null) {
                event.put("workflowNodeExecutionId", saved.getWorkflowNodeExecution().getId().toString());
                event.put("nodeKey", saved.getWorkflowNodeExecution().getWorkflowNode().getNodeKey());
            }
            if (saved.getWorkerId() != null) {
                event.put("workerId", saved.getWorkerId().toString());
            }
            if (saved.getBusinessReferenceId() != null) {
                event.put("businessReference", saved.getBusinessReferenceId());
            }
            if (saved.getSourceApplication() != null) {
                event.put("applicationName", saved.getSourceApplication());
            }
            if (saved.getNamespace() != null) {
                event.put("namespaceId", saved.getNamespace().getId().toString());
                if (saved.getNamespace().getTenantId() != null) {
                    event.put("tenantId", saved.getNamespace().getTenantId().toString());
                }
            }

            String payload = com.fasterxml.jackson.databind.json.JsonMapper.builder().findAndAddModules().build().writeValueAsString(event);
            redisTemplate.convertAndSend("orchestration:local:events:global:stream", payload);
        } catch (Exception e) {
            log.warn("Failed to publish live event to Redis: {}", e.getMessage());
        }

        log.info("Task execution {} transitioned: {} -> {} (Actor: {}, Reason: {})",
                saved.getId(), currentStatus, targetStatus, actorId, reason);
        return saved;
    }

    private boolean isTerminalState(TaskStatus status) {
        return status == TaskStatus.SUCCEEDED || status == TaskStatus.FAILED || 
               status == TaskStatus.CANCELLED || status == TaskStatus.TIMED_OUT || 
               status == TaskStatus.LOST || status == TaskStatus.SKIPPED;
    }
}
