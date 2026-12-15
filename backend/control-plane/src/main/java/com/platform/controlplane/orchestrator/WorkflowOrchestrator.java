package com.platform.controlplane.orchestrator;

import com.platform.controlplane.domain.*;
import com.platform.controlplane.domain.state.TaskExecutionStateMachine;
import com.platform.controlplane.domain.state.WorkflowExecutionStateMachine;
import com.platform.controlplane.domain.state.WorkflowNodeExecutionStateMachine;
import com.platform.controlplane.domain.WorkflowNodeExecution.NodeStatus;
import com.platform.controlplane.domain.WorkflowExecution.WorkflowStatus;
import com.platform.controlplane.outbox.OutboxService;
import com.platform.controlplane.repository.*;
import com.platform.eventcontracts.TaskDispatchMessage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.retry.annotation.Retryable;
import org.springframework.retry.annotation.Backoff;
import org.springframework.dao.TransientDataAccessException;
import org.springframework.transaction.TransactionSystemException;

import java.util.*;
import java.util.stream.Collectors;
import java.time.OffsetDateTime;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.networknt.schema.JsonSchemaFactory;
import com.networknt.schema.SpecVersion;
import com.networknt.schema.JsonSchema;
import com.networknt.schema.ValidationMessage;

@Service
public class WorkflowOrchestrator {
    private static final Logger log = LoggerFactory.getLogger(WorkflowOrchestrator.class);

    private final WorkflowExecutionRepository workflowExecutionRepository;
    private final WorkflowNodeExecutionRepository nodeExecutionRepository;
    private final WorkflowEdgeRepository edgeRepository;
    private final WorkflowNodeRepository nodeRepository;
    private final TaskExecutionRepository taskExecutionRepository;
    
    private final WorkflowExecutionStateMachine workflowStateMachine;
    private final WorkflowNodeExecutionStateMachine nodeStateMachine;
    private final TaskExecutionStateMachine taskStateMachine;
    private final OutboxService outboxService;
    private final WorkflowSagaOrchestrator sagaOrchestrator;
    private final ObjectMapper objectMapper;

    public WorkflowOrchestrator(WorkflowExecutionRepository workflowExecutionRepository,
                                WorkflowNodeExecutionRepository nodeExecutionRepository,
                                WorkflowEdgeRepository edgeRepository,
                                WorkflowNodeRepository nodeRepository,
                                TaskExecutionRepository taskExecutionRepository,
                                WorkflowExecutionStateMachine workflowStateMachine,
                                WorkflowNodeExecutionStateMachine nodeStateMachine,
                                TaskExecutionStateMachine taskStateMachine,
                                OutboxService outboxService,
                                WorkflowSagaOrchestrator sagaOrchestrator,
                                ObjectMapper objectMapper) {
        this.workflowExecutionRepository = workflowExecutionRepository;
        this.nodeExecutionRepository = nodeExecutionRepository;
        this.edgeRepository = edgeRepository;
        this.nodeRepository = nodeRepository;
        this.taskExecutionRepository = taskExecutionRepository;
        this.workflowStateMachine = workflowStateMachine;
        this.nodeStateMachine = nodeStateMachine;
        this.taskStateMachine = taskStateMachine;
        this.outboxService = outboxService;
        this.sagaOrchestrator = sagaOrchestrator;
        this.objectMapper = objectMapper;
    }

    @Retryable(
        retryFor = {TransientDataAccessException.class, TransactionSystemException.class},
        maxAttempts = 3,
        backoff = @Backoff(delay = 1000, multiplier = 2.0)
    )
    @Transactional
    public void startWorkflow(WorkflowExecution execution) {
        log.info("Starting workflow execution: {}", execution.getId());
        // Load DAG nodes
        List<WorkflowNode> nodes = nodeRepository.findByWorkflowVersionId(execution.getWorkflowVersion().getId());
        List<WorkflowEdge> edges = edgeRepository.findByWorkflowVersionId(execution.getWorkflowVersion().getId());

        // Create node executions for all nodes, default to BLOCKED
        Map<UUID, WorkflowNodeExecution> nodeExecMap = new HashMap<>();
        for (WorkflowNode node : nodes) {
            WorkflowNodeExecution nodeExec = new WorkflowNodeExecution(execution, node, NodeStatus.BLOCKED);
            nodeExec = nodeExecutionRepository.save(nodeExec);
            nodeExecMap.put(node.getId(), nodeExec);
        }

        // Publish event for CREATED state after persistence succeeds
        outboxService.writeEvent("WORKFLOW_EXECUTION", execution.getId(), "WORKFLOW_CREATED", execution.getId().toString());

        workflowStateMachine.transitionTo(execution, WorkflowStatus.RUNNING, "SYSTEM", "orchestrator", "Start Workflow Run", null);

        // Advance to resolve root nodes (nodes with no incoming edges)
        advanceWorkflow(execution, nodeExecMap, nodes, edges);
    }

    @Retryable(
        retryFor = {TransientDataAccessException.class, TransactionSystemException.class},
        maxAttempts = 3,
        backoff = @Backoff(delay = 1000, multiplier = 2.0)
    )
    @Transactional
    public void cancelWorkflow(UUID executionId, String reason, String requestedBy) {
        log.info("Cancelling workflow execution: {}", executionId);
        Optional<WorkflowExecution> opt = workflowExecutionRepository.findById(executionId);
        if (opt.isEmpty()) return;
        
        WorkflowExecution execution = opt.get();
        if (execution.getStatus() == WorkflowStatus.SUCCEEDED || execution.getStatus() == WorkflowStatus.FAILED || execution.getStatus() == WorkflowStatus.CANCELLED) {
            return; // Already in a terminal state
        }
        
        execution.setCancellationReason(reason);
        execution.setCancellationRequestedBy(requestedBy);
        workflowStateMachine.transitionTo(execution, WorkflowStatus.CANCELLED, "SYSTEM", requestedBy, reason, null);
        
        // Find all running tasks and send cancel events
        List<TaskExecution> runningTasks = taskExecutionRepository.findByWorkflowExecutionId(executionId).stream()
            .filter(t -> t.getStatus() == TaskExecution.TaskStatus.RUNNING || t.getStatus() == TaskExecution.TaskStatus.CLAIMED || t.getStatus() == TaskExecution.TaskStatus.QUEUED)
            .collect(Collectors.toList());
            
        for (TaskExecution task : runningTasks) {
            taskStateMachine.transitionTo(task, TaskExecution.TaskStatus.CANCELLED, "SYSTEM", requestedBy, "Workflow cancelled", null);
            if (task.getWorkerId() != null) {
                // Dispatch cancel event to the specific worker
                outboxService.writeEvent("WORKER", task.getWorkerId(), "TASK_CANCELLED", Map.of("taskExecutionId", task.getId()));
            }
        }
    }

    @Transactional
    public void advanceWorkflow(UUID workflowExecId) {
        WorkflowExecution execution = workflowExecutionRepository.findById(workflowExecId).orElseThrow();
        List<WorkflowNodeExecution> nodeExecs = nodeExecutionRepository.findByWorkflowExecutionId(workflowExecId);
        java.util.Map<UUID, WorkflowNodeExecution> nodeExecMap = nodeExecs.stream().collect(Collectors.toMap(e -> e.getWorkflowNode().getId(), e -> e));
        List<com.platform.controlplane.domain.WorkflowNode> nodes = nodeRepository.findByWorkflowVersionId(execution.getWorkflowVersion().getId());
        List<com.platform.controlplane.domain.WorkflowEdge> edges = edgeRepository.findByWorkflowVersionId(execution.getWorkflowVersion().getId());
        advanceWorkflow(workflowExecId, nodeExecMap, nodes, edges);
    }

    @Retryable(
        retryFor = {TransientDataAccessException.class, TransactionSystemException.class},
        maxAttempts = 3,
        backoff = @Backoff(delay = 1000, multiplier = 2.0)
    )
    @Transactional
    public void handleTaskCompleted(UUID taskExecutionId) {
        Optional<TaskExecution> taskOpt = taskExecutionRepository.findById(taskExecutionId);
        if (taskOpt.isEmpty()) return;
        TaskExecution task = taskOpt.get();

        if (task.getWorkflowExecution() == null || task.getWorkflowNodeExecution() == null) {
            // Standalone task, no workflow orchestration needed
            return;
        }

        UUID workflowExecId = task.getWorkflowExecution().getId();
        log.info("Task execution {} completed. Advancing workflow execution {}", taskExecutionId, workflowExecId);

        WorkflowNodeExecution nodeExec = task.getWorkflowNodeExecution();
        
        // Ensure node goes through RUNNING state if it's currently QUEUED (e.g., fast synchronous execution)
        if (nodeExec.getStatus() == NodeStatus.QUEUED) {
            nodeStateMachine.transitionTo(nodeExec, NodeStatus.RUNNING, "SYSTEM", "orchestrator", "Auto-transition to Running", null);
        }

        if (isTerminal(nodeExec.getStatus())) {
            log.info("Node execution {} is already in terminal state {}, ignoring duplicate completion", nodeExec.getId(), nodeExec.getStatus());
            return;
        }

        WorkflowExecution execution = workflowExecutionRepository.findById(workflowExecId).orElseThrow();

        // Capture canonical IDs from task output
        if (task.getResultSummary() != null && !task.getResultSummary().isBlank()) {
            try {
                JsonNode resultNode = objectMapper.readTree(task.getResultSummary());
                
                if (resultNode.hasNonNull("orderId")) {
                    String outputOrderId = resultNode.get("orderId").asText();
                    if (execution.getOrderId() != null && !execution.getOrderId().equals(outputOrderId)) {
                        log.warn("Task execution {} returned mismatched orderId {}. Expected {}.", task.getId(), outputOrderId, execution.getOrderId());
                        nodeStateMachine.transitionTo(nodeExec, NodeStatus.FAILED, "SYSTEM", "orchestrator", "OrderId Mismatch", "Task returned output for different order");
                        return; // Halt and let next pass handle failure
                    }
                }

                // Persist node outputs
                ObjectNode maskedOutput = (ObjectNode) resultNode.deepCopy();
                maskedOutput.remove("creditCard");
                maskedOutput.remove("cvv");
                maskedOutput.remove("cardNumber");
                
                nodeExec.setOutputPayload(objectMapper.writeValueAsString(maskedOutput));
                nodeExec.setWorkerId(task.getWorkerId() != null ? task.getWorkerId().toString() : null);
                nodeExec.setCompletedAt(task.getFinishedAt() != null ? task.getFinishedAt() : java.time.OffsetDateTime.now());
                nodeExec.setCorrelationId(execution.getBusinessReferenceId());
                nodeExecutionRepository.save(nodeExec);

                boolean executionUpdated = false;
                if (resultNode.hasNonNull("packageId")) {
                    execution.setPackageId(resultNode.get("packageId").asText());
                    executionUpdated = true;
                }
                if (resultNode.hasNonNull("shippingLabelId")) {
                    execution.setShippingLabelId(resultNode.get("shippingLabelId").asText());
                    executionUpdated = true;
                }
                if (resultNode.hasNonNull("trackingId")) {
                    execution.setTrackingId(resultNode.get("trackingId").asText());
                    executionUpdated = true;
                }
                if (executionUpdated) {
                    workflowExecutionRepository.save(execution);
                }
            } catch (Exception e) {
                log.error("Failed to parse task execution result summary for task {}: {}", task.getId(), e.getMessage());
            }
        }

        if (task.getStatus() == TaskExecution.TaskStatus.SUCCEEDED) {
            nodeStateMachine.transitionTo(nodeExec, NodeStatus.SUCCEEDED, "SYSTEM", "orchestrator", "Task Succeeded", null);
            outboxService.writeEvent("WORKFLOW_NODE_EXECUTION", nodeExec.getId(), "NODE_SUCCEEDED", nodeExec.getId().toString());
        } else if (task.getStatus() == TaskExecution.TaskStatus.WAITING_FOR_EVENT) {
            nodeExec.setWaitingReason(task.getFailureMessage() != null ? task.getFailureMessage() : "Waiting for external input");
            // Optionally parse required inputs from resultSummary if provided by the task
            nodeStateMachine.transitionTo(nodeExec, NodeStatus.WAITING_FOR_INPUT, "SYSTEM", "orchestrator", "Task Waiting for Input", null);
            outboxService.writeEvent("WORKFLOW_NODE_EXECUTION", nodeExec.getId(), "NODE_WAITING_FOR_INPUT", nodeExec.getId().toString());
        } else {
            nodeExec.setFailureCode(task.getFailureCode());
            nodeExec.setFailureCategory(task.getFailureCategory());
            nodeExec.setFailureMessage(task.getFailureMessage());
            nodeExec.setFailedAt(OffsetDateTime.now());

            boolean retryable = task.getRetryable() != null ? task.getRetryable() : false;
            if (task.getRetryable() == null) {
                String codesStr = task.getTaskVersion().getRetryableFailureCodes();
                if (codesStr != null && !codesStr.isBlank() && task.getFailureCode() != null) {
                    List<String> codes = Arrays.asList(codesStr.split(","));
                    if (codes.contains(task.getFailureCode().trim())) {
                        retryable = true;
                    }
                } else if (task.getFailureType() == TaskExecution.FailureType.TIMEOUT || task.getFailureType() == TaskExecution.FailureType.INFRASTRUCTURE) {
                    retryable = true;
                }
            }

            if (retryable) {
                int maxAttempts = task.getTaskVersion().getMaxRetries();
                if (nodeExec.getAttemptCount() <= maxAttempts) {
                    nodeExec.setRetryable(true);
                    int delay = task.getTaskVersion().getRetryBackoffSeconds() * (int) Math.pow(2, nodeExec.getAttemptCount() - 1);
                    int maxDelay = task.getTaskVersion().getMaxRetryBackoffSeconds();
                    delay = Math.min(delay, maxDelay);
                    nodeExec.setNextRetryAt(OffsetDateTime.now().plusSeconds(delay));
                    nodeStateMachine.transitionTo(nodeExec, WorkflowNodeExecution.NodeStatus.RETRY_SCHEDULED, "SYSTEM", "orchestrator", "Task Failed, Scheduling Retry", task.getFailureMessage());
                } else {
                    nodeExec.setRetryable(false);
                    nodeStateMachine.transitionTo(nodeExec, WorkflowNodeExecution.NodeStatus.FAILED, "SYSTEM", "orchestrator", "Task Failed (Retries Exhausted)", task.getFailureMessage());
                    outboxService.writeEvent("WORKFLOW_NODE_EXECUTION", nodeExec.getId(), "NODE_FAILED", nodeExec.getId().toString());
                }
            } else {
                nodeExec.setRetryable(false);
                nodeStateMachine.transitionTo(nodeExec, WorkflowNodeExecution.NodeStatus.FAILED, "SYSTEM", "orchestrator", "Task Failed (Permanent)", task.getFailureMessage());
                outboxService.writeEvent("WORKFLOW_NODE_EXECUTION", nodeExec.getId(), "NODE_FAILED", nodeExec.getId().toString());
            }
        }

        // Load all current node executions and progress the workflow
        List<WorkflowNodeExecution> nodeExecs = nodeExecutionRepository.findByWorkflowExecutionId(workflowExecId);
        Map<UUID, WorkflowNodeExecution> nodeExecMap = nodeExecs.stream()
                .collect(Collectors.toMap(ne -> ne.getWorkflowNode().getId(), ne -> ne));

        List<WorkflowNode> nodes = nodeRepository.findByWorkflowVersionId(execution.getWorkflowVersion().getId());
        List<WorkflowEdge> edges = edgeRepository.findByWorkflowVersionId(execution.getWorkflowVersion().getId());

        advanceWorkflow(workflowExecId, nodeExecMap, nodes, edges);
    }

    private void advanceWorkflow(UUID workflowExecId,
                                 Map<UUID, WorkflowNodeExecution> nodeExecMap,
                                 List<WorkflowNode> nodes,
                                 List<WorkflowEdge> edges) {
        WorkflowExecution execution = workflowExecutionRepository.findById(workflowExecId).orElseThrow();
        advanceWorkflow(execution, nodeExecMap, nodes, edges);
    }

    private void advanceWorkflow(WorkflowExecution execution,
                                 Map<UUID, WorkflowNodeExecution> nodeExecMap,
                                 List<WorkflowNode> nodes,
                                 List<WorkflowEdge> edges) {

        if (execution.getStatus() == WorkflowStatus.CANCELLATION_REQUESTED) {
            log.info("Workflow execution {} cancellation requested. Cancelling nodes.", execution.getId());
            workflowStateMachine.transitionTo(execution, WorkflowStatus.CANCELLING, "SYSTEM", "orchestrator", "Cancellation Processing", execution.getCancellationReason());
            cancelRunningNodesAndFail(execution, nodeExecMap, "Workflow Cancelled: " + execution.getCancellationReason());
            workflowStateMachine.transitionTo(execution, WorkflowStatus.CANCELLED, "SYSTEM", "orchestrator", "Cancellation Complete", null);
            return;
        }
        
        if (execution.getStatus() == WorkflowStatus.COMPENSATION_REQUIRED) {
            log.info("Workflow execution {} compensation required. Starting compensation.", execution.getId());
            workflowStateMachine.transitionTo(execution, WorkflowStatus.COMPENSATING, "SYSTEM", "orchestrator", "Compensation Processing", null);
            sagaOrchestrator.processCompensations(execution.getId());
            return;
        }
        
        if (execution.getStatus() == WorkflowStatus.COMPENSATING) {
            sagaOrchestrator.processCompensations(execution.getId());
            return;
        }

        if (execution.getStatus() == WorkflowStatus.RESUMING) {
            workflowStateMachine.transitionTo(execution, WorkflowStatus.RUNNING, "SYSTEM", "orchestrator", "Workflow Resumed", null);
        }

        if (execution.getStatus() != WorkflowStatus.RUNNING) {
            log.warn("Workflow execution {} is not running (Status: {}). Skipping advance.", execution.getId(), execution.getStatus());
            return;
        }

        // Map incoming edges to nodes (targetNode -> list of sourceNodes)
        Map<UUID, List<UUID>> incomingEdges = new HashMap<>();
        for (WorkflowNode node : nodes) {
            incomingEdges.put(node.getId(), new ArrayList<>());
        }
        for (WorkflowEdge edge : edges) {
            incomingEdges.get(edge.getTargetNode().getId()).add(edge.getSourceNode().getId());
        }

        boolean failFastTriggered = false;
        String failureDetails = null;

        // Verify if any node failed and strategy is FAIL_FAST
        if (execution.getWorkflowVersion().getFailureStrategy() == WorkflowDefinitionVersion.FailureStrategy.FAIL_FAST) {
            for (WorkflowNodeExecution nodeExec : nodeExecMap.values()) {
                if (nodeExec.getStatus() == NodeStatus.FAILED && !nodeExec.getWorkflowNode().isContinueOnFailure()) {
                    failFastTriggered = true;
                    failureDetails = "Node '" + nodeExec.getWorkflowNode().getDisplayName() + "' failed.";
                    break;
                }
            }
        }

        if (failFastTriggered) {
            log.warn("Fail-fast strategy triggered for workflow {}. Cancelling outstanding runs.", execution.getId());
            cancelRunningNodesAndFail(execution, nodeExecMap, failureDetails);
            
            // Trigger Compensation if required (for demonstration, we always assume it's required if there's a failure in a saga-based workflow)
            workflowStateMachine.transitionTo(execution, WorkflowStatus.COMPENSATION_REQUIRED, "SYSTEM", "orchestrator", "Failure triggered compensation", failureDetails);
            sagaOrchestrator.processCompensations(execution.getId());
            return;
        }

        // Check each BLOCKED node to see if it can transition to READY
        boolean stateChanged = false;
        List<WorkflowNodeExecution> readyNodesToSubmit = new ArrayList<>();

        for (WorkflowNode node : nodes) {
            WorkflowNodeExecution nodeExec = nodeExecMap.get(node.getId());
            if (nodeExec.getStatus() != NodeStatus.BLOCKED) {
                continue; // Only check blocked nodes
            }

            List<UUID> upstreamIds = incomingEdges.get(node.getId());
            if (upstreamIds.isEmpty()) {
                // Root node, ready to run immediately
                readyNodesToSubmit.add(nodeExec);
                stateChanged = true;
            } else {
                // Non-root node, check dependency rules
                boolean dependenciesSatisfied = checkDependencyRule(node.getDependencyRule(), upstreamIds, nodeExecMap);
                if (dependenciesSatisfied) {
                    readyNodesToSubmit.add(nodeExec);
                    stateChanged = true;
                } else if (shouldSkipNode(node.getDependencyRule(), upstreamIds, nodeExecMap)) {
                    // Skip node because dependencies failed and continueOnFailure/failFast didn't fail the workflow
                    nodeStateMachine.transitionTo(nodeExec, NodeStatus.SKIPPED, "SYSTEM", "orchestrator", "Dependencies failed/skipped", "Skipped due to upstream failure");
                    stateChanged = true;
                }
            }
        }

        // Submit ready nodes
        for (WorkflowNodeExecution nodeExec : readyNodesToSubmit) {
            submitNodeTask(execution, nodeExec, nodeExecMap, incomingEdges.get(nodeExec.getWorkflowNode().getId()));
        }

        // If we made changes to node states, re-evaluate if the workflow has completed
        if (stateChanged) {
            // Reload node states to make sure we evaluate completion accurately
            List<WorkflowNodeExecution> updatedNodeExecs = nodeExecutionRepository.findByWorkflowExecutionId(execution.getId());
            nodeExecMap = updatedNodeExecs.stream().collect(Collectors.toMap(ne -> ne.getWorkflowNode().getId(), ne -> ne));
        }

        // Check if workflow is complete
        checkWorkflowCompletion(execution, nodeExecMap);
    }

    private boolean checkDependencyRule(WorkflowNode.DependencyRule rule, List<UUID> upstreamIds, Map<UUID, WorkflowNodeExecution> nodeExecMap) {
        switch (rule) {
            case ALL_SUCCESS:
                // All upstream nodes must be SUCCEEDED (or SKIPPED if continueOnFailure)
                return upstreamIds.stream().allMatch(id -> {
                    NodeStatus status = nodeExecMap.get(id).getStatus();
                    return status == NodeStatus.SUCCEEDED || status == NodeStatus.SKIPPED;
                });
            case ALL_DONE:
                // All upstream nodes must be terminal
                return upstreamIds.stream().allMatch(id -> isTerminal(nodeExecMap.get(id).getStatus()));
            case ANY_SUCCESS:
                // At least one upstream node is SUCCEEDED and others terminal
                boolean anySucceeded = upstreamIds.stream().anyMatch(id -> nodeExecMap.get(id).getStatus() == NodeStatus.SUCCEEDED);
                boolean allDone = upstreamIds.stream().allMatch(id -> isTerminal(nodeExecMap.get(id).getStatus()));
                return anySucceeded && allDone;
            default:
                return false;
        }
    }

    private boolean shouldSkipNode(WorkflowNode.DependencyRule rule, List<UUID> upstreamIds, Map<UUID, WorkflowNodeExecution> nodeExecMap) {
        // A node should be skipped if its dependencies will never be satisfied
        // e.g. for ALL_SUCCESS, if any upstream node has failed and cannot be retried
        if (rule == WorkflowNode.DependencyRule.ALL_SUCCESS || rule == WorkflowNode.DependencyRule.ANY_SUCCESS) {
            boolean anyUpstreamFailed = upstreamIds.stream().anyMatch(id -> {
                NodeStatus s = nodeExecMap.get(id).getStatus();
                return s == NodeStatus.FAILED || s == NodeStatus.CANCELLED;
            });
            boolean allUpstreamDone = upstreamIds.stream().allMatch(id -> isTerminal(nodeExecMap.get(id).getStatus()));
            return anyUpstreamFailed && allUpstreamDone;
        }
        return false;
    }

    private boolean isTerminal(NodeStatus status) {
        return status == NodeStatus.SUCCEEDED || status == NodeStatus.FAILED || 
               status == NodeStatus.CANCELLED || status == NodeStatus.SKIPPED ||
               status == NodeStatus.RETRY_EXHAUSTED;
    }

    private void submitNodeTask(WorkflowExecution workflowExec, WorkflowNodeExecution nodeExec, Map<UUID, WorkflowNodeExecution> nodeExecMap, List<UUID> upstreamIds) {
        WorkflowNode node = nodeExec.getWorkflowNode();
        TaskDefinitionVersion version = node.getTaskVersion();
        if (version == null) {
            version = node.getTaskDefinition().getCurrentVersion();
        }

        // Do not transition to QUEUED or READY yet
        
        // Resolve task input first
        String resolvedInput = nodeExec.getResolvedInput();
        ObjectNode finalPayload = objectMapper.createObjectNode();
        
        try {
            // 1. Base input
            if (workflowExec.getInputPayload() != null && !workflowExec.getInputPayload().isBlank()) {
                JsonNode baseNode = objectMapper.readTree(workflowExec.getInputPayload());
                if (baseNode.isObject()) {
                    finalPayload.setAll((ObjectNode) baseNode);
                }
            }

            // 2. Filter sensitive fields
            finalPayload.remove("creditCard");
            finalPayload.remove("cvv");
            finalPayload.remove("cardNumber");

            // 3. Merge upstream outputs
            if (upstreamIds != null) {
                for (UUID upId : upstreamIds) {
                    WorkflowNodeExecution upExec = nodeExecMap.get(upId);
                    if (upExec != null) {
                        String upResult = upExec.getOutputPayload();
                        if (upResult != null && !upResult.isBlank()) {
                            JsonNode upNode = objectMapper.readTree(upResult);
                            if (upNode.isObject()) {
                                finalPayload.setAll((ObjectNode) upNode);
                            }
                        }
                    }
                }
            }

            // 4. Node level overrides (inputMapping)
            String mappingStr = node.getInputMapping();
            if (mappingStr != null && !mappingStr.isBlank()) {
                JsonNode mappingNode = objectMapper.readTree(mappingStr);
                if (mappingNode.isObject()) {
                    mappingNode.fields().forEachRemaining(entry -> {
                        finalPayload.set(entry.getKey(), entry.getValue());
                    });
                }
            }
            
            resolvedInput = objectMapper.writeValueAsString(finalPayload);

            // 5. Schema Validation
            if (version.getInputSchema() != null && !version.getInputSchema().isBlank()) {
                try {
                    JsonSchemaFactory factory = JsonSchemaFactory.getInstance(SpecVersion.VersionFlag.V7);
                    JsonSchema schema = factory.getSchema(version.getInputSchema());
                    Set<ValidationMessage> errors = schema.validate(finalPayload);
                    if (!errors.isEmpty()) {
                        String errorMsgs = errors.stream().map(ValidationMessage::getMessage).collect(Collectors.joining(", "));
                        log.warn("Input validation failed for node {}: {}", node.getId(), errorMsgs);
                        nodeExec.setResolvedInput(resolvedInput);
                        nodeExecutionRepository.save(nodeExec);
                        nodeStateMachine.transitionTo(nodeExec, NodeStatus.FAILED, "SYSTEM", "orchestrator", "Validation Failed", errorMsgs);
                        return;
                    }
                } catch (Exception ex) {
                    log.error("Error parsing JSON schema for task version {}: {}", version.getId(), ex.getMessage());
                }
            }
            
            nodeExec.setResolvedInput(resolvedInput);
            
            // Only now, mark as READY since all preconditions are met
            // Prevent same attempt from being marked READY again (idempotency check)
            if (nodeExec.getStatus() != NodeStatus.READY && nodeExec.getStatus() != NodeStatus.QUEUED && nodeExec.getStatus() != NodeStatus.RUNNING && !isTerminal(nodeExec.getStatus())) {
                nodeExec = nodeExecutionRepository.save(nodeExec); // Persist resolved input before transition
                nodeStateMachine.transitionTo(nodeExec, NodeStatus.READY, "SYSTEM", "orchestrator", "Dependencies satisfied and input validated", null);
            }
            
            nodeExec.setAttemptCount(nodeExec.getAttemptCount() + 1);
            nodeExec = nodeExecutionRepository.save(nodeExec);
            nodeStateMachine.transitionTo(nodeExec, NodeStatus.QUEUED, "SYSTEM", "orchestrator", "Node Task Queued", null);

        } catch (Exception e) {
            log.error("Failed to resolve input for node {}: {}", node.getId(), e.getMessage());
            // Fallback to version default if parsing fails
            if (resolvedInput == null || resolvedInput.isBlank()) {
                resolvedInput = version.getDefaultInput();
            }
        }

        TaskExecution taskExec = new TaskExecution(
                workflowExec.getNamespace(),
                version,
                "WORKFLOW",
                workflowExec.getRequestedBy(),
                resolvedInput
        );
        
        // Propagate canonical IDs
        taskExec.setOrderId(workflowExec.getOrderId());
        taskExec.setCustomerId(workflowExec.getCustomerId());
        taskExec.setPackageId(workflowExec.getPackageId());
        taskExec.setShippingLabelId(workflowExec.getShippingLabelId());
        taskExec.setTrackingId(workflowExec.getTrackingId());
        taskExec.setSessionId(workflowExec.getSessionId());
        taskExec.setBusinessReferenceId(workflowExec.getBusinessReferenceId());
        taskExec.setBusinessReferenceType(workflowExec.getBusinessReferenceType());
        
        // Also extract from current final payload just in case they were generated upstream
        try {
            if (finalPayload.hasNonNull("packageId")) taskExec.setPackageId(finalPayload.get("packageId").asText());
            if (finalPayload.hasNonNull("shippingLabelId")) taskExec.setShippingLabelId(finalPayload.get("shippingLabelId").asText());
            if (finalPayload.hasNonNull("trackingId")) taskExec.setTrackingId(finalPayload.get("trackingId").asText());
        } catch (Exception ignored) { org.slf4j.LoggerFactory.getLogger(this.getClass()).error("Exception ignored", ignored); }

        taskExec.setWorkflowExecution(workflowExec);
        taskExec.setWorkflowNodeExecution(nodeExec);
        taskExec.setAttemptNumber(nodeExec.getAttemptCount());
        taskExec.setTenantId(workflowExec.getTenantId());
        taskExec.setStatus(TaskExecution.TaskStatus.QUEUED);
        
        taskExec = taskExecutionRepository.save(taskExec);

        nodeExec.setLatestTaskExecution(taskExec);
        nodeExecutionRepository.save(nodeExec);

        // Transactional Outbox write
        TaskDispatchMessage msg = new TaskDispatchMessage(
                taskExec.getId(),
                taskExec.getTenantId(),
                version.getTaskDefinition().getTaskKey(),
                version.getVersionNumber(),
                taskExec.getAttemptNumber(),
                version.getQueueKey()
        );
        outboxService.writeEvent("TASK_EXECUTION", taskExec.getId(), "TASK_DISPATCH", msg);

        log.info("Submitted node task {} for workflow node {}", taskExec.getId(), node.getDisplayName());
    }

    private void cancelRunningNodesAndFail(WorkflowExecution execution, Map<UUID, WorkflowNodeExecution> nodeExecMap, String failureDetails) {
        // Cancel any active tasks in this workflow run
        for (WorkflowNodeExecution nodeExec : nodeExecMap.values()) {
            if (nodeExec.getStatus() == NodeStatus.RUNNING || nodeExec.getStatus() == NodeStatus.QUEUED) {
                nodeStateMachine.transitionTo(nodeExec, NodeStatus.CANCELLED, "SYSTEM", "orchestrator", "Cancelled by fail-fast strategy", null);
                TaskExecution task = nodeExec.getLatestTaskExecution();
                if (task != null && (task.getStatus() == TaskExecution.TaskStatus.RUNNING || task.getStatus() == TaskExecution.TaskStatus.QUEUED)) {
                    taskStateMachine.transitionTo(task, TaskExecution.TaskStatus.CANCEL_REQUESTED, "SYSTEM", "orchestrator", "Fail-fast cancel", null);
                }
            } else if (nodeExec.getStatus() == NodeStatus.BLOCKED || nodeExec.getStatus() == NodeStatus.READY) {
                nodeStateMachine.transitionTo(nodeExec, NodeStatus.CANCELLED, "SYSTEM", "orchestrator", "Cancelled by upstream fail-fast", null);
            }
        }

        workflowStateMachine.transitionTo(execution, WorkflowStatus.FAILED, "SYSTEM", "orchestrator", "Fail-fast trigger", failureDetails);
    }

    private void checkWorkflowCompletion(WorkflowExecution execution, Map<UUID, WorkflowNodeExecution> nodeExecMap) {
        boolean allDone = nodeExecMap.values().stream().allMatch(ne -> isTerminal(ne.getStatus()));
        if (!allDone) {
            return; // Still running nodes
        }

        boolean anyFailed = nodeExecMap.values().stream().anyMatch(ne -> ne.getStatus() == NodeStatus.FAILED);
        if (anyFailed) {
            workflowStateMachine.transitionTo(execution, WorkflowStatus.FAILED, "SYSTEM", "orchestrator", "Workflow Execution Failed", "One or more nodes failed.");
        } else {
            workflowStateMachine.transitionTo(execution, WorkflowStatus.SUCCEEDED, "SYSTEM", "orchestrator", "Workflow Execution Succeeded", null);
        }
    }
}
