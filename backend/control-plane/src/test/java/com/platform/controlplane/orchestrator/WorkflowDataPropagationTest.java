package com.platform.controlplane.orchestrator;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.platform.controlplane.domain.*;
import com.platform.controlplane.domain.WorkflowExecution.WorkflowStatus;
import com.platform.controlplane.domain.WorkflowNodeExecution.NodeStatus;
import com.platform.controlplane.domain.state.WorkflowNodeExecutionStateMachine;
import com.platform.controlplane.domain.state.WorkflowExecutionStateMachine;
import com.platform.controlplane.repository.*;
import com.platform.controlplane.outbox.OutboxService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;

import java.time.OffsetDateTime;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

public class WorkflowDataPropagationTest {

    private WorkflowOrchestrator workflowOrchestrator;

    @Mock private WorkflowExecutionRepository workflowExecutionRepository;
    @Mock private WorkflowNodeRepository workflowNodeRepository;
    @Mock private WorkflowEdgeRepository workflowEdgeRepository;
    @Mock private WorkflowNodeExecutionRepository nodeExecutionRepository;
    @Mock private TaskExecutionRepository taskExecutionRepository;
    @Mock private WorkflowExecutionStateMachine workflowStateMachine;
    @Mock private WorkflowNodeExecutionStateMachine nodeStateMachine;
    @Mock private com.platform.controlplane.domain.state.TaskExecutionStateMachine taskStateMachine;
    @Mock private OutboxService outboxService;
    @Mock private WorkflowSagaOrchestrator workflowSagaOrchestrator;

    private ObjectMapper objectMapper = new ObjectMapper();

    @BeforeEach
    public void setup() {
        MockitoAnnotations.openMocks(this);
        workflowOrchestrator = new WorkflowOrchestrator(
                workflowExecutionRepository,
                nodeExecutionRepository,
                workflowEdgeRepository,
                workflowNodeRepository,
                taskExecutionRepository,
                workflowStateMachine,
                nodeStateMachine,
                taskStateMachine,
                outboxService,
                workflowSagaOrchestrator,
                objectMapper
        );
    }

    @Test
    public void testWorkflowOutputPropagationAndExclusions() throws Exception {
        UUID tenantId = UUID.randomUUID();
        
        Namespace ns = new Namespace();
        ns.setKey("test-ns");
        ns.setName("Test");
        ns.setTenantId(tenantId);

        TaskDefinition taskDef = new TaskDefinition();
        taskDef.setNamespace(ns);
        taskDef.setTaskKey("test-task");
        taskDef.setName("Test");

        TaskDefinitionVersion taskVer = new TaskDefinitionVersion();
        taskVer.setTaskDefinition(taskDef);
        taskVer.setVersionNumber(1);
        taskVer.setHandlerKey("handler");
        taskVer.setTimeoutSeconds(30);
        taskVer.setMaxRetries(2);

        WorkflowDefinition wfDef = new WorkflowDefinition();
        wfDef.setNamespace(ns);
        wfDef.setWorkflowKey("test-wf");
        wfDef.setName("Test");

        WorkflowDefinitionVersion wfVer = new WorkflowDefinitionVersion();
        wfVer.setWorkflowDefinition(wfDef);
        wfVer.setVersionNumber(1);
        wfVer.setId(UUID.randomUUID());

        WorkflowNode node1 = new WorkflowNode();
        node1.setId(UUID.randomUUID());
        node1.setWorkflowVersion(wfVer);
        node1.setTaskDefinition(taskDef);
        node1.setNodeKey("node1");
        node1.setDependencyRule(WorkflowNode.DependencyRule.ALL_SUCCESS);
        node1.setTaskVersion(taskVer);
        
        WorkflowNode node2 = new WorkflowNode();
        node2.setId(UUID.randomUUID());
        node2.setWorkflowVersion(wfVer);
        node2.setTaskDefinition(taskDef);
        node2.setNodeKey("node2");
        node2.setDependencyRule(WorkflowNode.DependencyRule.ALL_SUCCESS);
        node2.setTaskVersion(taskVer);

        WorkflowEdge edge = new WorkflowEdge();
        edge.setWorkflowVersion(wfVer);
        edge.setSourceNode(node1);
        edge.setTargetNode(node2);

        ObjectNode inputPayload = objectMapper.createObjectNode();
        inputPayload.put("orderId", "ORD-123");
        inputPayload.put("creditCard", "4111-1111");

        WorkflowExecution exec = new WorkflowExecution();
        exec.setId(UUID.randomUUID());
        exec.setTenantId(tenantId);
        exec.setNamespace(ns);
        exec.setWorkflowVersion(wfVer);
        exec.setStatus(WorkflowStatus.CREATED);
        exec.setInputPayload(objectMapper.writeValueAsString(inputPayload));
        exec.setOrderId("ORD-123");
        exec.setBusinessReferenceId("ORD-123");

        doAnswer(i -> {
            WorkflowExecution e = i.getArgument(0);
            e.setStatus(i.getArgument(1));
            return null;
        }).when(workflowStateMachine).transitionTo(any(), any(), any(), any(), any(), any());

        doAnswer(i -> {
            WorkflowNodeExecution ne = i.getArgument(0);
            ne.setStatus(i.getArgument(1));
            return null;
        }).when(nodeStateMachine).transitionTo(any(), any(), any(), any(), any(), any());

        when(workflowExecutionRepository.findById(exec.getId())).thenReturn(Optional.of(exec));
        
        doAnswer(i -> {
            TaskExecution te = i.getArgument(0);
            te.setStatus(i.getArgument(1));
            return null;
        }).when(taskStateMachine).transitionTo(any(), any(), any(), any(), any(), any());

        when(taskExecutionRepository.save(any(TaskExecution.class))).thenAnswer(i -> {
            TaskExecution te = i.getArgument(0);
            if (te.getId() == null) {
                te.setId(UUID.randomUUID());
            }
            return te;
        });
        when(workflowNodeRepository.findByWorkflowVersionId(wfVer.getId())).thenReturn(Arrays.asList(node1, node2));
        when(workflowEdgeRepository.findByWorkflowVersionId(wfVer.getId())).thenReturn(Collections.singletonList(edge));
        
        List<WorkflowNodeExecution> savedNodes = new ArrayList<>();
        when(nodeExecutionRepository.save(any(WorkflowNodeExecution.class))).thenAnswer(i -> {
            WorkflowNodeExecution ne = i.getArgument(0);
            if (ne.getId() == null) {
                ne.setId(UUID.randomUUID());
            }
            if (!savedNodes.contains(ne)) savedNodes.add(ne);
            return ne;
        });
        when(nodeExecutionRepository.findByWorkflowExecutionId(exec.getId())).thenAnswer(i -> new ArrayList<>(savedNodes));

        // Test startWorkflow
        workflowOrchestrator.startWorkflow(exec);

        verify(outboxService).writeEvent(eq("WORKFLOW_EXECUTION"), eq(exec.getId()), eq("WORKFLOW_CREATED"), eq(exec.getId().toString()));
        verify(workflowStateMachine).transitionTo(eq(exec), eq(WorkflowStatus.RUNNING), anyString(), anyString(), anyString(), isNull());

        // We capture the saved nodes to verify resolved input on Node1
        ArgumentCaptor<WorkflowNodeExecution> nodeCaptor = ArgumentCaptor.forClass(WorkflowNodeExecution.class);
        verify(nodeExecutionRepository, atLeastOnce()).save(nodeCaptor.capture());
        
        WorkflowNodeExecution capturedN1 = nodeCaptor.getAllValues().stream().filter(n -> n.getWorkflowNode().getNodeKey().equals("node1")).reduce((first, second) -> second).orElse(null);
        assertNotNull(capturedN1);
        
        // Node1 should have input resolved and sensitive field excluded
        assertTrue(capturedN1.getResolvedInput().contains("ORD-123"));
        assertFalse(capturedN1.getResolvedInput().contains("creditCard"), "Sensitive field must be excluded");
        
        TaskExecution t1 = capturedN1.getLatestTaskExecution();
        assertNotNull(t1, "latestTaskExecution should have been set by startWorkflow");
        t1.setStatus(TaskExecution.TaskStatus.SUCCEEDED);
        ObjectNode t1Out = objectMapper.createObjectNode();
        t1Out.put("trackingId", "TRK-123");
        t1Out.put("cvv", "123");
        t1.setResultSummary(objectMapper.writeValueAsString(t1Out));
        
        when(taskExecutionRepository.findById(t1.getId())).thenReturn(Optional.of(t1));
        
        // Ensure the workflow execution and nodes are mocked to return the updated state
        capturedN1.setStatus(NodeStatus.RUNNING);
        WorkflowNodeExecution capturedN2 = savedNodes.stream().filter(n -> n.getWorkflowNode().getNodeKey().equals("node2")).findFirst().get();
        capturedN2.setStatus(NodeStatus.BLOCKED);
        // The mock for findByWorkflowExecutionId will naturally pick up these changes because they are the same references.
        
        workflowOrchestrator.handleTaskCompleted(t1.getId());
        
        verify(nodeStateMachine).transitionTo(eq(capturedN1), eq(NodeStatus.SUCCEEDED), anyString(), anyString(), anyString(), isNull());
        verify(outboxService).writeEvent(eq("WORKFLOW_NODE_EXECUTION"), eq(capturedN1.getId()), eq("NODE_SUCCEEDED"), eq(capturedN1.getId().toString()));
        
        assertTrue(capturedN1.getOutputPayload().contains("TRK-123"));
        assertFalse(capturedN1.getOutputPayload().contains("cvv"), "CVV must be stripped from node output payload");

        // The next advanceWorkflow will process node2. It should merge node1's output.
        // Node 2 should now have the input payload resolved
        ArgumentCaptor<WorkflowNodeExecution> node2Captor = ArgumentCaptor.forClass(WorkflowNodeExecution.class);
        verify(nodeExecutionRepository, atLeastOnce()).save(node2Captor.capture());
        
        WorkflowNodeExecution resolvedN2 = node2Captor.getAllValues().stream()
                .filter(n -> n.getWorkflowNode().getNodeKey().equals("node2") && n.getResolvedInput() != null)
                .reduce((first, second) -> second).orElse(null);
        
        assertNotNull(resolvedN2);
        assertTrue(resolvedN2.getResolvedInput().contains("TRK-123"), "Node 2 input should contain TRK-123");
        assertFalse(resolvedN2.getResolvedInput().contains("cvv"), "CVV should remain stripped");
    }
}
