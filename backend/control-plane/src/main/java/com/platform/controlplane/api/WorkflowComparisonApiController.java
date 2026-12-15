package com.platform.controlplane.api;

import com.platform.controlplane.domain.TaskExecution;
import com.platform.controlplane.domain.WorkflowExecution;
import com.platform.controlplane.repository.TaskExecutionRepository;
import com.platform.controlplane.repository.WorkflowExecutionRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.*;

@RestController
@RequestMapping("/api/v1/workflows/compare")
@PreAuthorize("hasAnyRole('OPERATOR', 'PLATFORM_ADMIN')")
public class WorkflowComparisonApiController {

    private final WorkflowExecutionRepository executionRepository;
    private final TaskExecutionRepository taskRepository;

    public WorkflowComparisonApiController(WorkflowExecutionRepository executionRepository, TaskExecutionRepository taskRepository) {
        this.executionRepository = executionRepository;
        this.taskRepository = taskRepository;
    }

    @GetMapping
    public ResponseEntity<Map<String, Object>> compareExecutions(
            @RequestParam UUID id1,
            @RequestParam UUID id2) {
            
        Optional<WorkflowExecution> w1 = executionRepository.findById(id1);
        Optional<WorkflowExecution> w2 = executionRepository.findById(id2);

        if (w1.isEmpty() || w2.isEmpty()) {
            return ResponseEntity.notFound().build();
        }

        WorkflowExecution ex1 = w1.get();
        WorkflowExecution ex2 = w2.get();

        List<TaskExecution> tasks1 = taskRepository.findByWorkflowExecutionIdOrderByQueuedAtAsc(id1);
        List<TaskExecution> tasks2 = taskRepository.findByWorkflowExecutionIdOrderByQueuedAtAsc(id2);

        Map<String, Object> comparison = new LinkedHashMap<>();
        
        comparison.put("execution1", buildSummary(ex1, tasks1));
        comparison.put("execution2", buildSummary(ex2, tasks2));

        // Diff summary
        Map<String, Object> diff = new LinkedHashMap<>();
        diff.put("durationDiffMs", (ex2.getDurationMs() != null ? ex2.getDurationMs() : 0) - (ex1.getDurationMs() != null ? ex1.getDurationMs() : 0));
        diff.put("statusChanged", !ex1.getStatus().equals(ex2.getStatus()));
        diff.put("taskCountDiff", tasks2.size() - tasks1.size());
        diff.put("inputChanged", !Objects.equals(ex1.getInputPayload(), ex2.getInputPayload()));

        comparison.put("diff", diff);

        return ResponseEntity.ok(comparison);
    }

    private Map<String, Object> buildSummary(WorkflowExecution ex, List<TaskExecution> tasks) {
        Map<String, Object> sum = new LinkedHashMap<>();
        sum.put("id", ex.getId());
        sum.put("status", ex.getStatus().name());
        sum.put("durationMs", ex.getDurationMs());
        sum.put("inputPayload", ex.getInputPayload());
        sum.put("taskCount", tasks.size());
        sum.put("isSimulation", ex.isSimulation());
        sum.put("failureMessage", ex.getFailureMessage());

        List<Map<String, Object>> taskSums = new ArrayList<>();
        for (TaskExecution t : tasks) {
            Map<String, Object> ts = new HashMap<>();
            String name = (t.getTaskVersion() != null && t.getTaskVersion().getTaskDefinition() != null) ? 
                          t.getTaskVersion().getTaskDefinition().getName() : "Unknown";
            ts.put("taskName", name);
            ts.put("status", t.getStatus().name());
            ts.put("durationMs", t.getDurationMs());
            ts.put("retries", 0);
            taskSums.add(ts);
        }
        sum.put("tasks", taskSums);
        return sum;
    }
}
