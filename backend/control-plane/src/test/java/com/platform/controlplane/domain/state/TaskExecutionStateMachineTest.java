package com.platform.controlplane.domain.state;

import com.platform.controlplane.domain.Namespace;
import com.platform.controlplane.domain.TaskDefinition;
import com.platform.controlplane.domain.TaskDefinitionVersion;
import com.platform.controlplane.domain.TaskExecution;
import com.platform.controlplane.domain.TaskExecution.TaskStatus;
import com.platform.controlplane.repository.ExecutionStateHistoryRepository;
import com.platform.controlplane.repository.TaskExecutionRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentMatchers;
import org.mockito.Mock;
import org.mockito.Mockito;
import org.mockito.MockitoAnnotations;
import org.springframework.data.redis.core.RedisTemplate;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

public class TaskExecutionStateMachineTest {

    @Mock
    private TaskExecutionRepository taskExecutionRepository;
    
    @Mock
    private ExecutionStateHistoryRepository stateHistoryRepository;
    
    @Mock
    private RedisTemplate<String, Object> redisTemplate;

    private TaskExecutionStateMachine stateMachine;

    @BeforeEach
    public void setUp() {
        MockitoAnnotations.openMocks(this);
        stateMachine = new TaskExecutionStateMachine(taskExecutionRepository, stateHistoryRepository, redisTemplate);
    }

    @Test
    public void testValidTransition() {
        Namespace ns = new Namespace("test-ns", "Test Namespace", "Desc", "admin");
        TaskDefinition def = new TaskDefinition(ns, "test-task", "Test Task", "Desc", "admin");
        TaskDefinitionVersion version = new TaskDefinitionVersion();
        version.setTaskDefinition(def);
        version.setQueueKey("default");
        version.setTimeoutSeconds(60);

        TaskExecution execution = new TaskExecution(ns, version, "MANUAL", "admin", "{}");
        execution.setStatus(TaskStatus.CREATED);

        when(taskExecutionRepository.save(any(TaskExecution.class))).thenAnswer(invocation -> invocation.getArgument(0));

        TaskExecution updated = stateMachine.transitionTo(execution, TaskStatus.QUEUED, "USER", "admin", "Queue Task", "details");

        assertEquals(TaskStatus.QUEUED, updated.getStatus());
        verify(taskExecutionRepository, times(1)).save(execution);
        verify(stateHistoryRepository, times(1)).save(any());
    }

    @Test
    public void testInvalidTransitionThrowsException() {
        Namespace ns = new Namespace("test-ns", "Test Namespace", "Desc", "admin");
        TaskDefinition def = new TaskDefinition(ns, "test-task", "Test Task", "Desc", "admin");
        TaskDefinitionVersion version = new TaskDefinitionVersion();
        version.setTaskDefinition(def);
        version.setQueueKey("default");
        version.setTimeoutSeconds(60);

        TaskExecution execution = new TaskExecution(ns, version, "MANUAL", "admin", "{}");
        execution.setStatus(TaskStatus.CREATED);

        // Transition from CREATED to RUNNING directly is invalid (must go through QUEUED/DISPATCHED/CLAIMED)
        assertThrows(IllegalStateException.class, () -> {
            stateMachine.transitionTo(execution, TaskStatus.RUNNING, "SYSTEM", "worker-1", "Direct run", "details");
        });

        verify(taskExecutionRepository, never()).save(any());
        verify(stateHistoryRepository, never()).save(any());
    }
}
