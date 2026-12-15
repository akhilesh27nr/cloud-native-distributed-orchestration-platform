package com.platform.controlplane.api;

import com.platform.controlplane.domain.WorkflowCheckpoint;
import com.platform.controlplane.domain.WorkflowExecution;
import com.platform.controlplane.repository.WorkflowCheckpointRepository;
import com.platform.controlplane.repository.WorkflowExecutionRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/intelligence/checkpoints")
@PreAuthorize("hasAnyRole('OPERATOR', 'PLATFORM_ADMIN')")
public class WorkflowCheckpointApiController {

    private final WorkflowCheckpointRepository checkpointRepository;
    private final WorkflowExecutionRepository executionRepository;

    public WorkflowCheckpointApiController(WorkflowCheckpointRepository checkpointRepository, WorkflowExecutionRepository executionRepository) {
        this.checkpointRepository = checkpointRepository;
        this.executionRepository = executionRepository;
    }

    @GetMapping("/{executionId}")
    public ResponseEntity<List<WorkflowCheckpoint>> getCheckpoints(@PathVariable UUID executionId) {
        return ResponseEntity.ok(checkpointRepository.findByWorkflowExecutionIdOrderByCreatedAtDesc(executionId));
    }

    @PostMapping("/{executionId}")
    public ResponseEntity<WorkflowCheckpoint> createCheckpoint(@PathVariable UUID executionId, @RequestBody WorkflowCheckpoint cp) {
        return executionRepository.findById(executionId).map(exec -> {
            WorkflowCheckpoint newCp = new WorkflowCheckpoint();
            newCp.setWorkflowExecution(exec);
            newCp.setCheckpointName(cp.getCheckpointName());
            newCp.setStatePayload(cp.getStatePayload());
            newCp.setCreatedBy(getCurrentUser());
            return ResponseEntity.ok(checkpointRepository.save(newCp));
        }).orElse(ResponseEntity.notFound().build());
    }

    @PostMapping("/{checkpointId}/restore")
    public ResponseEntity<WorkflowExecution> restoreCheckpoint(@PathVariable UUID checkpointId) {
        return checkpointRepository.findById(checkpointId).map(cp -> {
            WorkflowExecution original = cp.getWorkflowExecution();
            // In a real system, this spawns a NEW execution with the checkpoint state
            // to avoid duplicating past tasks and keep audit cleanly separated.
            WorkflowExecution restored = new WorkflowExecution();
            restored.setWorkflowVersion(original.getWorkflowVersion());
            restored.setTriggerType(original.getTriggerType());
            restored.setRequestedBy(getCurrentUser());
            restored.setInputPayload(cp.getStatePayload());
            restored.setNamespace(original.getNamespace());
            restored.setBusinessReferenceId(original.getBusinessReferenceId());
            restored.setBusinessReferenceType(original.getBusinessReferenceType());
            restored.setReplayOfExecutionId(original.getId());
            return ResponseEntity.ok(executionRepository.save(restored));
        }).orElse(ResponseEntity.notFound().build());
    }

    private String getCurrentUser() {
        try { return SecurityContextHolder.getContext().getAuthentication().getName(); }
        catch (Exception e) { return "system"; }
    }
}
