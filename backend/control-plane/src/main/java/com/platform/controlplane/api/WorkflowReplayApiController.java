package com.platform.controlplane.api;

import com.platform.controlplane.domain.WorkflowExecution;
import com.platform.controlplane.repository.WorkflowExecutionRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.time.OffsetDateTime;
import java.util.*;

@RestController
@RequestMapping("/api/v1/workflows/replay")
@PreAuthorize("hasAnyRole('OPERATOR', 'PLATFORM_ADMIN')")
public class WorkflowReplayApiController {

    private final WorkflowExecutionRepository executionRepository;

    public WorkflowReplayApiController(WorkflowExecutionRepository executionRepository) {
        this.executionRepository = executionRepository;
    }

    @PostMapping("/{executionId}")
    public ResponseEntity<WorkflowExecution> replayWorkflow(
            @PathVariable UUID executionId,
            @RequestBody(required = false) Map<String, Object> options) {

        return executionRepository.findById(executionId).map(original -> {
            WorkflowExecution replay = new WorkflowExecution();
            replay.setNamespace(original.getNamespace());
            replay.setWorkflowVersion(original.getWorkflowVersion());
            replay.setTriggerType(WorkflowExecution.TriggerType.RETRY);
            replay.setRequestedBy(getCurrentUser());
            replay.setReplayOfExecutionId(original.getId());
            replay.setBusinessReferenceId(original.getBusinessReferenceId());
            replay.setBusinessReferenceType(original.getBusinessReferenceType());
            replay.setTenantId(original.getTenantId());
            
            // Check options for overrides or simulation
            boolean isSimulation = options != null && Boolean.TRUE.equals(options.get("isSimulation"));
            replay.setSimulation(isSimulation);

            if (options != null && options.containsKey("overridePayload")) {
                replay.setInputPayload((String) options.get("overridePayload"));
            } else {
                replay.setInputPayload(original.getInputPayload());
            }

            replay.setCreatedAt(OffsetDateTime.now());
            replay.setStatus(WorkflowExecution.WorkflowStatus.CREATED);

            // Save new execution, preserving the original
            return ResponseEntity.ok(executionRepository.save(replay));
        }).orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/history/{executionId}")
    public ResponseEntity<List<WorkflowExecution>> getReplayHistory(@PathVariable UUID executionId) {
        // In a real query, we'd add a finder method. For now, filter in memory or mock.
        List<WorkflowExecution> all = executionRepository.findAll();
        List<WorkflowExecution> replays = new ArrayList<>();
        for (WorkflowExecution e : all) {
            if (executionId.equals(e.getReplayOfExecutionId())) {
                replays.add(e);
            }
        }
        replays.sort((a, b) -> b.getCreatedAt().compareTo(a.getCreatedAt()));
        return ResponseEntity.ok(replays);
    }

    private String getCurrentUser() {
        try { return SecurityContextHolder.getContext().getAuthentication().getName(); }
        catch (Exception e) { return "system"; }
    }
}
