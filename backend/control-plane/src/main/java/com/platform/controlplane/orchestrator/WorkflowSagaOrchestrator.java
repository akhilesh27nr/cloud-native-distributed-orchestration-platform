package com.platform.controlplane.orchestrator;

import com.platform.controlplane.domain.*;
import com.platform.controlplane.domain.WorkflowNodeExecution.NodeStatus;
import com.platform.controlplane.domain.state.WorkflowExecutionStateMachine;
import com.platform.controlplane.outbox.OutboxService;
import com.platform.controlplane.repository.*;
import com.platform.eventcontracts.TaskDispatchMessage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.util.*;

@Service
public class WorkflowSagaOrchestrator {
    private static final Logger log = LoggerFactory.getLogger(WorkflowSagaOrchestrator.class);

    private final WorkflowExecutionRepository executionRepository;
    private final WorkflowNodeExecutionRepository nodeExecutionRepository;
    private final TaskExecutionRepository taskExecutionRepository;
    private final TaskDefinitionRepository taskDefinitionRepository;
    private final TaskDefinitionVersionRepository taskDefinitionVersionRepository;
    private final WorkflowExecutionStateMachine workflowStateMachine;
    private final OutboxService outboxService;

    // Mapping from original task handler key to compensation task handler key
    private static final Map<String, String> COMPENSATION_MAP = Map.of(
        "reserve_inventory", "release_inventory_compensation",
        "process_payment", "refund_payment_compensation"
    );

    public WorkflowSagaOrchestrator(WorkflowExecutionRepository executionRepository,
                                    WorkflowNodeExecutionRepository nodeExecutionRepository,
                                    TaskExecutionRepository taskExecutionRepository,
                                    TaskDefinitionRepository taskDefinitionRepository,
                                    TaskDefinitionVersionRepository taskDefinitionVersionRepository,
                                    WorkflowExecutionStateMachine workflowStateMachine,
                                    OutboxService outboxService) {
        this.executionRepository = executionRepository;
        this.nodeExecutionRepository = nodeExecutionRepository;
        this.taskExecutionRepository = taskExecutionRepository;
        this.taskDefinitionRepository = taskDefinitionRepository;
        this.taskDefinitionVersionRepository = taskDefinitionVersionRepository;
        this.workflowStateMachine = workflowStateMachine;
        this.outboxService = outboxService;
    }

    public void processCompensations(UUID workflowExecutionId) {
        WorkflowExecution execution = executionRepository.findById(workflowExecutionId).orElseThrow();
        
        if (execution.getStatus() != WorkflowExecution.WorkflowStatus.COMPENSATING) {
            log.warn("Execution {} is not in COMPENSATING state. Current: {}", workflowExecutionId, execution.getStatus());
            return;
        }

        List<WorkflowNodeExecution> nodeExecs = nodeExecutionRepository.findByWorkflowExecutionId(workflowExecutionId);
        
        // Find nodes that SUCCEEDED and need compensation
        List<WorkflowNodeExecution> toCompensate = new ArrayList<>();
        for (WorkflowNodeExecution ne : nodeExecs) {
            if (ne.getStatus() == NodeStatus.SUCCEEDED) {
                String handlerKey = ne.getWorkflowNode().getTaskDefinition().getTaskKey();
                if (COMPENSATION_MAP.containsKey(handlerKey)) {
                    toCompensate.add(ne);
                }
            }
        }

        if (toCompensate.isEmpty()) {
            log.info("No nodes require compensation for workflow {}. Marking as CANCELLED/FAILED.", workflowExecutionId);
            finishCompensation(execution);
            return;
        }

        // For simplicity, we create and dispatch compensation tasks concurrently
        boolean allCompensated = true;
        for (WorkflowNodeExecution ne : toCompensate) {
            String originalHandlerKey = ne.getWorkflowNode().getTaskDefinition().getTaskKey();
            String compHandlerKey = COMPENSATION_MAP.get(originalHandlerKey);
            
            // Check if compensation task already exists
            Optional<TaskExecution> existingComp = taskExecutionRepository.findByWorkflowExecutionId(workflowExecutionId).stream()
                .filter(t -> compHandlerKey.equals(t.getTaskVersion().getTaskDefinition().getTaskKey()) && t.getWorkflowNodeExecution().getId().equals(ne.getId()))
                .findFirst();
                
            if (existingComp.isPresent()) {
                TaskExecution compTask = existingComp.get();
                if (compTask.getStatus() != TaskExecution.TaskStatus.SUCCEEDED && compTask.getStatus() != TaskExecution.TaskStatus.FAILED) {
                    allCompensated = false; // Still waiting
                }
            } else {
                log.info("Dispatching compensation task {} for node {}", compHandlerKey, ne.getWorkflowNode().getDisplayName());

                TaskDefinitionVersion compVer = resolveOrCreateCompensationTaskVersion(execution, compHandlerKey);

                // Inherit input from the original node execution (e.g. orderId)
                TaskExecution origTask = taskExecutionRepository.findByWorkflowExecutionId(execution.getId()).stream()
                    .filter(t -> t.getWorkflowNodeExecution() != null && t.getWorkflowNodeExecution().getId().equals(ne.getId()))
                    .findFirst().orElse(null);
                String payload = origTask != null ? origTask.getInputPayload() : execution.getInputPayload();

                TaskExecution compTask = new TaskExecution(
                        execution.getNamespace(),
                        compVer,
                        "SAGA_COMPENSATION",
                        "saga",
                        payload
                );
                compTask.setTenantId(execution.getTenantId());
                compTask.setWorkflowExecution(execution);
                compTask.setWorkflowNodeExecution(ne);
                compTask.setStatus(TaskExecution.TaskStatus.QUEUED);
                compTask.setOrderId(execution.getOrderId());
                compTask.setCustomerId(execution.getCustomerId());
                compTask.setSessionId(execution.getSessionId());
                compTask.setBusinessReferenceId(execution.getBusinessReferenceId());
                compTask.setBusinessReferenceType(execution.getBusinessReferenceType());
                compTask.setSourceApplication(execution.getSourceApplication());

                compTask = taskExecutionRepository.save(compTask);

                TaskDispatchMessage msg = new TaskDispatchMessage(
                        compTask.getId(),
                        execution.getTenantId(),
                        compHandlerKey,
                        compVer.getVersionNumber(),
                        compTask.getAttemptNumber(),
                        compTask.getQueueKey()
                );
                outboxService.writeEvent("TASK_EXECUTION", compTask.getId(), "TASK_DISPATCH", msg);
                allCompensated = false;
            }
        }
        
        if (allCompensated) {
            log.info("All compensations completed for workflow {}", workflowExecutionId);
            finishCompensation(execution);
        }
    }

    private TaskDefinitionVersion resolveOrCreateCompensationTaskVersion(WorkflowExecution execution, String compHandlerKey) {
        Namespace namespace = execution.getNamespace();
        TaskDefinition def = taskDefinitionRepository.findByNamespaceIdAndTaskKey(namespace.getId(), compHandlerKey)
                .orElseGet(() -> {
                    TaskDefinition created = new TaskDefinition(namespace, compHandlerKey, compHandlerKey + " Task",
                            "Auto-registered saga compensation task", "saga");
                    created.setTenantId(execution.getTenantId());
                    return taskDefinitionRepository.save(created);
                });

        if (def.getCurrentVersion() != null) {
            return def.getCurrentVersion();
        }
        return taskDefinitionVersionRepository.findByTaskDefinitionIdOrderByVersionNumberDesc(def.getId())
                .stream()
                .findFirst()
                .orElseGet(() -> {
                    TaskDefinitionVersion ver = new TaskDefinitionVersion();
                    ver.setTaskDefinition(def);
                    ver.setVersionNumber(1);
                    ver.setExecutionType(TaskDefinitionVersion.ExecutionType.JAVA_HANDLER);
                    ver.setHandlerKey(compHandlerKey);
                    ver.setQueueKey("default");
                    ver.setTimeoutSeconds(300);
                    ver.setMaxRetries(3);
                    TaskDefinitionVersion savedVer = taskDefinitionVersionRepository.save(ver);
                    def.setCurrentVersion(savedVer);
                    taskDefinitionRepository.save(def);
                    return savedVer;
                });
    }
    
    private void finishCompensation(WorkflowExecution execution) {
        // Find if the workflow was cancelled or failed originally
        // For now, if we are compensating, it means it failed.
        workflowStateMachine.transitionTo(execution, WorkflowExecution.WorkflowStatus.FAILED, "SYSTEM", "saga", "Compensations completed", execution.getCancellationReason());
    }
}
