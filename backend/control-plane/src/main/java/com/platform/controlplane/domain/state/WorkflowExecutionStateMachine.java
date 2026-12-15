package com.platform.controlplane.domain.state;

import com.platform.controlplane.domain.ExecutionStateHistory;
import com.platform.controlplane.domain.WorkflowExecution;
import com.platform.controlplane.domain.WorkflowExecution.WorkflowStatus;
import com.platform.controlplane.repository.ExecutionStateHistoryRepository;
import com.platform.controlplane.repository.WorkflowExecutionRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.*;

@Service
public class WorkflowExecutionStateMachine {
    private static final Logger log = LoggerFactory.getLogger(WorkflowExecutionStateMachine.class);

    private final WorkflowExecutionRepository workflowExecutionRepository;
    private final ExecutionStateHistoryRepository stateHistoryRepository;
    private final org.springframework.data.redis.core.RedisTemplate<String, Object> redisTemplate;
    private final com.platform.controlplane.outbox.OutboxService outboxService;

    private static final Map<WorkflowStatus, Set<WorkflowStatus>> VALID_TRANSITIONS = new EnumMap<>(WorkflowStatus.class);

    static {
        VALID_TRANSITIONS.put(WorkflowStatus.CREATED, Set.of(WorkflowStatus.RUNNING, WorkflowStatus.CANCELLED, WorkflowStatus.CANCELLATION_REQUESTED, WorkflowStatus.FAILED));
        VALID_TRANSITIONS.put(WorkflowStatus.RUNNING, Set.of(WorkflowStatus.SUCCEEDED, WorkflowStatus.FAILED, WorkflowStatus.CANCELLED, WorkflowStatus.CANCELLATION_REQUESTED, WorkflowStatus.PAUSED));
        VALID_TRANSITIONS.put(WorkflowStatus.PAUSED, Set.of(WorkflowStatus.RESUMING, WorkflowStatus.RUNNING, WorkflowStatus.CANCELLATION_REQUESTED, WorkflowStatus.CANCELLED));
        VALID_TRANSITIONS.put(WorkflowStatus.RESUMING, Set.of(WorkflowStatus.RUNNING, WorkflowStatus.FAILED, WorkflowStatus.CANCELLATION_REQUESTED, WorkflowStatus.CANCELLED));
        
        VALID_TRANSITIONS.put(WorkflowStatus.CANCELLATION_REQUESTED, Set.of(WorkflowStatus.CANCELLING));
        VALID_TRANSITIONS.put(WorkflowStatus.CANCELLING, Set.of(WorkflowStatus.CANCELLED, WorkflowStatus.CANCELLATION_FAILED, WorkflowStatus.COMPENSATION_REQUIRED));

        VALID_TRANSITIONS.put(WorkflowStatus.SUCCEEDED, Set.of(WorkflowStatus.COMPENSATION_REQUIRED));
        VALID_TRANSITIONS.put(WorkflowStatus.FAILED, Set.of(WorkflowStatus.COMPENSATION_REQUIRED));
        VALID_TRANSITIONS.put(WorkflowStatus.CANCELLED, Set.of(WorkflowStatus.COMPENSATION_REQUIRED));

        VALID_TRANSITIONS.put(WorkflowStatus.COMPENSATION_REQUIRED, Set.of(WorkflowStatus.COMPENSATING));
        VALID_TRANSITIONS.put(WorkflowStatus.COMPENSATING, Set.of(WorkflowStatus.COMPENSATED, WorkflowStatus.COMPENSATION_FAILED));

        VALID_TRANSITIONS.put(WorkflowStatus.COMPENSATED, Collections.emptySet());
        VALID_TRANSITIONS.put(WorkflowStatus.COMPENSATION_FAILED, Collections.emptySet());
        VALID_TRANSITIONS.put(WorkflowStatus.CANCELLATION_FAILED, Collections.emptySet());
    }

    public WorkflowExecutionStateMachine(WorkflowExecutionRepository workflowExecutionRepository,
                                         ExecutionStateHistoryRepository stateHistoryRepository,
                                         org.springframework.data.redis.core.RedisTemplate<String, Object> redisTemplate,
                                         com.platform.controlplane.outbox.OutboxService outboxService) {
        this.workflowExecutionRepository = workflowExecutionRepository;
        this.stateHistoryRepository = stateHistoryRepository;
        this.redisTemplate = redisTemplate;
        this.outboxService = outboxService;
    }

    @Transactional
    public synchronized WorkflowExecution transitionTo(WorkflowExecution execution, WorkflowStatus targetStatus, 
                                                      String actorType, String actorId, String reason, String details) {
        WorkflowStatus currentStatus = execution.getStatus();

        if (currentStatus == targetStatus) {
            return execution;
        }

        Set<WorkflowStatus> allowed = VALID_TRANSITIONS.get(currentStatus);
        if (allowed == null || !allowed.contains(targetStatus)) {
            throw new IllegalStateException(String.format("Invalid transition for workflow execution %s: %s -> %s",
                    execution.getId(), currentStatus, targetStatus));
        }

        execution.setStatus(targetStatus);
        
        if (targetStatus == WorkflowStatus.RUNNING && execution.getStartedAt() == null) {
            execution.setStartedAt(OffsetDateTime.now());
        }
        
        if (targetStatus == WorkflowStatus.SUCCEEDED || targetStatus == WorkflowStatus.FAILED || targetStatus == WorkflowStatus.CANCELLED) {
            execution.setFinishedAt(OffsetDateTime.now());
            if (execution.getStartedAt() != null) {
                execution.setDurationMs(java.time.Duration.between(execution.getStartedAt(), execution.getFinishedAt()).toMillis());
            }
        }

        WorkflowExecution saved = workflowExecutionRepository.save(execution);

        // Record history
        ExecutionStateHistory history = new ExecutionStateHistory(
                "WORKFLOW",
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
        
        // Publish Outbox Event
        String eventName = "WORKFLOW_" + targetStatus.name();
        java.util.Map<String, Object> eventPayload = new java.util.HashMap<>();
        eventPayload.put("eventId", UUID.randomUUID().toString());
        eventPayload.put("workflowId", saved.getId().toString());
        eventPayload.put("workflowDefinitionName", saved.getWorkflowVersion().getWorkflowDefinition().getName());
        eventPayload.put("version", saved.getWorkflowVersion().getVersionNumber());
        eventPayload.put("previousStatus", currentStatus.name());
        eventPayload.put("newStatus", targetStatus.name());
        eventPayload.put("orderId", saved.getBusinessReferenceId());
        eventPayload.put("businessReference", saved.getBusinessReferenceId());
        eventPayload.put("progressSummary", "Transitioned to " + targetStatus.name());
        eventPayload.put("failureReason", saved.getFailureMessage());
        eventPayload.put("tenantId", saved.getTenantId());
        eventPayload.put("namespaceId", saved.getNamespace() != null ? saved.getNamespace().getId().toString() : null);
        eventPayload.put("correlationId", history.getCorrelationId());
        eventPayload.put("timestamp", history.getEventTimestamp());
        eventPayload.put("sequenceNumber", saved.getVersion());

        outboxService.writeEvent("WORKFLOW_EXECUTION", saved.getId(), eventName, eventPayload);

        try {
            java.util.Map<String, Object> event = new java.util.HashMap<>(eventPayload);
            event.put("eventType", "WORKFLOW_STATUS_UPDATED");
            event.put("status", targetStatus.name());
            
            redisTemplate.convertAndSend("orchestration:local:events:global:stream",
                    com.fasterxml.jackson.databind.json.JsonMapper.builder().findAndAddModules().build().writeValueAsString(event));
        } catch (Exception e) {
            log.warn("Failed to publish workflow execution event to Redis", e);
        }

        log.info("Workflow execution {} transitioned: {} -> {} (Actor: {}, Reason: {})", 
                saved.getId(), currentStatus, targetStatus, actorId, reason);
        return saved;
    }
}
