package com.platform.controlplane.domain.state;

import com.platform.controlplane.domain.Namespace;
import com.platform.controlplane.domain.WorkflowDefinition;
import com.platform.controlplane.domain.WorkflowDefinitionVersion;
import com.platform.controlplane.domain.WorkflowExecution;
import com.platform.controlplane.domain.WorkflowExecution.WorkflowStatus;
import com.platform.controlplane.repository.ExecutionStateHistoryRepository;
import com.platform.controlplane.repository.WorkflowExecutionRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

public class WorkflowExecutionStateMachineTest {

    @Mock
    private WorkflowExecutionRepository workflowExecutionRepository;
    
    @Mock
    private ExecutionStateHistoryRepository stateHistoryRepository;
    
    @Mock
    private org.springframework.data.redis.core.RedisTemplate<String, Object> redisTemplate;
    
    @Mock
    private com.platform.controlplane.outbox.OutboxService outboxService;

    private WorkflowExecutionStateMachine stateMachine;

    @BeforeEach
    public void setUp() {
        MockitoAnnotations.openMocks(this);
        stateMachine = new WorkflowExecutionStateMachine(workflowExecutionRepository, stateHistoryRepository, redisTemplate, outboxService);
    }

    @Test
    public void testValidTransition() {
        Namespace ns = new Namespace("test-ns", "Test Namespace", "Desc", "admin");
        WorkflowDefinition def = new WorkflowDefinition(ns, "test-wf", "Test Workflow", "Desc", "admin");
        WorkflowDefinitionVersion version = new WorkflowDefinitionVersion();
        version.setWorkflowDefinition(def);

        WorkflowExecution execution = new WorkflowExecution();
        execution.setNamespace(ns);
        execution.setWorkflowVersion(version);
        execution.setStatus(WorkflowStatus.CREATED);

        when(workflowExecutionRepository.save(any(WorkflowExecution.class))).thenAnswer(invocation -> invocation.getArgument(0));

        WorkflowExecution updated = stateMachine.transitionTo(execution, WorkflowStatus.RUNNING, "SYSTEM", "orchestrator", "Start Workflow", "details");

        assertEquals(WorkflowStatus.RUNNING, updated.getStatus());
        verify(workflowExecutionRepository, times(1)).save(execution);
        verify(stateHistoryRepository, times(1)).save(any());
    }

    @Test
    public void testInvalidTransitionThrowsException() {
        Namespace ns = new Namespace("test-ns", "Test Namespace", "Desc", "admin");
        WorkflowDefinition def = new WorkflowDefinition(ns, "test-wf", "Test Workflow", "Desc", "admin");
        WorkflowDefinitionVersion version = new WorkflowDefinitionVersion();
        version.setWorkflowDefinition(def);

        WorkflowExecution execution = new WorkflowExecution();
        execution.setNamespace(ns);
        execution.setWorkflowVersion(version);
        execution.setStatus(WorkflowStatus.SUCCEEDED); // Already SUCCEEDED (terminal)

        assertThrows(IllegalStateException.class, () -> {
            stateMachine.transitionTo(execution, WorkflowStatus.RUNNING, "SYSTEM", "orchestrator", "Restart run", "details");
        });

        verify(workflowExecutionRepository, never()).save(any());
        verify(stateHistoryRepository, never()).save(any());
    }
}
