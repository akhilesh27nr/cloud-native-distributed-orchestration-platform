package com.platform.controlplane.orchestrator;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.platform.controlplane.domain.*;
import com.platform.controlplane.domain.state.TaskExecutionStateMachine;
import com.platform.controlplane.domain.state.WorkflowExecutionStateMachine;
import com.platform.controlplane.domain.state.WorkflowNodeExecutionStateMachine;
import com.platform.controlplane.outbox.OutboxService;
import com.platform.controlplane.repository.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
public class WorkflowOrchestratorTest {

    @Mock
    private WorkflowExecutionRepository workflowExecutionRepository;
    @Mock
    private WorkflowNodeExecutionRepository nodeExecutionRepository;
    @Mock
    private WorkflowEdgeRepository edgeRepository;
    @Mock
    private WorkflowNodeRepository nodeRepository;
    @Mock
    private TaskExecutionRepository taskExecutionRepository;
    @Mock
    private WorkflowExecutionStateMachine workflowStateMachine;
    @Mock
    private WorkflowNodeExecutionStateMachine nodeStateMachine;
    @Mock
    private TaskExecutionStateMachine taskStateMachine;
    @Mock
    private OutboxService outboxService;
    @Mock
    private WorkflowSagaOrchestrator sagaOrchestrator;
    @Mock
    private ObjectMapper objectMapper;

    @InjectMocks
    private WorkflowOrchestrator orchestrator;

    private WorkflowExecution execution;
    private WorkflowDefinitionVersion version;

    @BeforeEach
    void setUp() {
        version = new WorkflowDefinitionVersion();
        version.setId(UUID.randomUUID());
        
        execution = new WorkflowExecution();
        execution.setId(UUID.randomUUID());
        execution.setWorkflowVersion(version);
        execution.setStatus(WorkflowExecution.WorkflowStatus.CREATED);
    }

    @Test
    void testStartWorkflow_success() {
        WorkflowNode node = new WorkflowNode();
        node.setId(UUID.randomUUID());
        
        when(nodeRepository.findByWorkflowVersionId(version.getId())).thenReturn(List.of(node));
        when(edgeRepository.findByWorkflowVersionId(version.getId())).thenReturn(List.of());
        when(nodeExecutionRepository.save(any(WorkflowNodeExecution.class))).thenAnswer(i -> {
            WorkflowNodeExecution exec = i.getArgument(0);
            exec.setId(UUID.randomUUID());
            return exec;
        });

        orchestrator.startWorkflow(execution);

        verify(workflowStateMachine, times(1)).transitionTo(eq(execution), eq(WorkflowExecution.WorkflowStatus.RUNNING), any(), any(), any(), any());
        verify(outboxService, times(1)).writeEvent(any(), any(), eq("WORKFLOW_CREATED"), any());
        verify(nodeExecutionRepository, times(1)).save(any(WorkflowNodeExecution.class));
    }
    
    @Test
    void testCancelWorkflow_success() {
        when(workflowExecutionRepository.findById(execution.getId())).thenReturn(Optional.of(execution));
        
        TaskExecution task = new TaskExecution();
        task.setStatus(TaskExecution.TaskStatus.RUNNING);
        when(taskExecutionRepository.findByWorkflowExecutionId(execution.getId())).thenReturn(List.of(task));
        
        orchestrator.cancelWorkflow(execution.getId(), "User requested cancel", "user-1");
        
        verify(workflowStateMachine, times(1)).transitionTo(eq(execution), eq(WorkflowExecution.WorkflowStatus.CANCELLED), eq("SYSTEM"), eq("user-1"), eq("User requested cancel"), any());
        verify(taskStateMachine, times(1)).transitionTo(eq(task), eq(TaskExecution.TaskStatus.CANCELLED), any(), any(), any(), any());
    }
}
