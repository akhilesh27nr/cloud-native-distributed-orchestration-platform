package com.platform.controlplane.domain.state;

import com.platform.controlplane.domain.ExecutionStateHistory;
import com.platform.controlplane.domain.WorkflowNodeExecution;
import com.platform.controlplane.domain.WorkflowNodeExecution.NodeStatus;
import com.platform.controlplane.repository.ExecutionStateHistoryRepository;
import com.platform.controlplane.repository.WorkflowNodeExecutionRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.*;

@Service
public class WorkflowNodeExecutionStateMachine {
    private static final Logger log = LoggerFactory.getLogger(WorkflowNodeExecutionStateMachine.class);

    private final WorkflowNodeExecutionRepository nodeExecutionRepository;
    private final ExecutionStateHistoryRepository stateHistoryRepository;
    private final com.platform.controlplane.outbox.OutboxService outboxService;

    private static final Map<NodeStatus, Set<NodeStatus>> VALID_TRANSITIONS = new EnumMap<>(NodeStatus.class);

    static {
        VALID_TRANSITIONS.put(NodeStatus.BLOCKED, Set.of(NodeStatus.READY, NodeStatus.SKIPPED, NodeStatus.CANCELLED));
        VALID_TRANSITIONS.put(NodeStatus.READY, Set.of(NodeStatus.QUEUED, NodeStatus.CANCELLED, NodeStatus.SKIPPED));
        VALID_TRANSITIONS.put(NodeStatus.QUEUED, Set.of(NodeStatus.RUNNING, NodeStatus.CANCELLED, NodeStatus.FAILED));
        VALID_TRANSITIONS.put(NodeStatus.RUNNING, Set.of(NodeStatus.SUCCEEDED, NodeStatus.FAILED, NodeStatus.RETRY_WAIT, NodeStatus.RETRY_SCHEDULED, NodeStatus.RETRY_EXHAUSTED, NodeStatus.WAITING_FOR_INPUT, NodeStatus.CANCELLED, NodeStatus.SKIPPED));
        VALID_TRANSITIONS.put(NodeStatus.RETRY_WAIT, Set.of(NodeStatus.QUEUED, NodeStatus.CANCELLED, NodeStatus.FAILED));
        VALID_TRANSITIONS.put(NodeStatus.RETRY_SCHEDULED, Set.of(NodeStatus.RETRYING, NodeStatus.QUEUED, NodeStatus.CANCELLED, NodeStatus.FAILED));
        VALID_TRANSITIONS.put(NodeStatus.RETRYING, Set.of(NodeStatus.RUNNING, NodeStatus.FAILED, NodeStatus.CANCELLED));
        VALID_TRANSITIONS.put(NodeStatus.WAITING_FOR_INPUT, Set.of(NodeStatus.READY, NodeStatus.QUEUED, NodeStatus.CANCELLED, NodeStatus.FAILED));

        VALID_TRANSITIONS.put(NodeStatus.SUCCEEDED, Collections.emptySet());
        VALID_TRANSITIONS.put(NodeStatus.FAILED, Set.of(NodeStatus.RETRY_SCHEDULED));
        VALID_TRANSITIONS.put(NodeStatus.CANCELLED, Collections.emptySet());
        VALID_TRANSITIONS.put(NodeStatus.SKIPPED, Collections.emptySet());
        VALID_TRANSITIONS.put(NodeStatus.RETRY_EXHAUSTED, Collections.emptySet());
    }

    public WorkflowNodeExecutionStateMachine(WorkflowNodeExecutionRepository nodeExecutionRepository,
                                             ExecutionStateHistoryRepository stateHistoryRepository,
                                             com.platform.controlplane.outbox.OutboxService outboxService) {
        this.nodeExecutionRepository = nodeExecutionRepository;
        this.stateHistoryRepository = stateHistoryRepository;
        this.outboxService = outboxService;
    }

    @Transactional
    public synchronized WorkflowNodeExecution transitionTo(WorkflowNodeExecution execution, NodeStatus targetStatus, 
                                                          String actorType, String actorId, String reason, String details) {
        NodeStatus currentStatus = execution.getStatus();

        if (currentStatus == targetStatus) {
            return execution;
        }

        Set<NodeStatus> allowed = VALID_TRANSITIONS.get(currentStatus);
        if (allowed == null || !allowed.contains(targetStatus)) {
            throw new IllegalStateException(String.format("Invalid transition for workflow node execution %s: %s -> %s",
                    execution.getId(), currentStatus, targetStatus));
        }

        execution.setStatus(targetStatus);
        
        if (targetStatus == NodeStatus.READY && execution.getReadyAt() == null) {
            execution.setReadyAt(OffsetDateTime.now());
        }
        if (targetStatus == NodeStatus.RUNNING && execution.getStartedAt() == null) {
            execution.setStartedAt(OffsetDateTime.now());
        }
        
        if (targetStatus == NodeStatus.SUCCEEDED || targetStatus == NodeStatus.FAILED || 
            targetStatus == NodeStatus.CANCELLED || targetStatus == NodeStatus.SKIPPED) {
            execution.setFinishedAt(OffsetDateTime.now());
        }

        WorkflowNodeExecution saved = nodeExecutionRepository.save(execution);

        // Record history
        ExecutionStateHistory history = new ExecutionStateHistory(
                "WORKFLOW_NODE",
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
        String eventName = "NODE_" + targetStatus.name();
        java.util.Map<String, Object> eventPayload = new java.util.HashMap<>();
        eventPayload.put("eventId", UUID.randomUUID().toString());
        eventPayload.put("workflowExecutionId", saved.getWorkflowExecution().getId());
        eventPayload.put("nodeExecutionId", saved.getId());
        eventPayload.put("nodeName", saved.getWorkflowNode().getDisplayName());
        eventPayload.put("previousStatus", currentStatus.name());
        eventPayload.put("newStatus", targetStatus.name());
        eventPayload.put("taskExecutionId", saved.getTaskExecutionId());
        eventPayload.put("workerId", saved.getWorkerId());
        eventPayload.put("attemptNumber", saved.getAttemptCount());
        eventPayload.put("businessReference", saved.getWorkflowExecution().getBusinessReferenceId());
        eventPayload.put("tenantId", saved.getWorkflowExecution().getTenantId());
        eventPayload.put("namespaceId", saved.getWorkflowExecution().getNamespace() != null ? saved.getWorkflowExecution().getNamespace().getId().toString() : null);
        eventPayload.put("correlationId", history.getCorrelationId());
        eventPayload.put("timestamp", history.getEventTimestamp());
        eventPayload.put("sequenceNumber", saved.getVersion());

        outboxService.writeEvent("WORKFLOW_NODE_EXECUTION", saved.getId(), eventName, eventPayload);

        log.info("Workflow node execution {} transitioned: {} -> {} (Actor: {}, Reason: {})", 
                saved.getId(), currentStatus, targetStatus, actorId, reason);
        return saved;
    }
}
