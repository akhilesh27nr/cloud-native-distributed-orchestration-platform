package com.platform.controlplane.api;

import com.platform.controlplane.domain.WorkflowVariable;
import com.platform.controlplane.repository.WorkflowExecutionRepository;
import com.platform.controlplane.repository.WorkflowVariableRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/intelligence/variables")
@PreAuthorize("hasAnyRole('OPERATOR', 'PLATFORM_ADMIN')")
public class WorkflowVariableApiController {

    private final WorkflowVariableRepository variableRepository;
    private final WorkflowExecutionRepository executionRepository;

    public WorkflowVariableApiController(WorkflowVariableRepository variableRepository, WorkflowExecutionRepository executionRepository) {
        this.variableRepository = variableRepository;
        this.executionRepository = executionRepository;
    }

    @GetMapping("/{executionId}")
    public ResponseEntity<List<WorkflowVariable>> getVariables(@PathVariable UUID executionId) {
        List<WorkflowVariable> vars = variableRepository.findByWorkflowExecutionId(executionId);
        // Mask secrets before returning
        vars.forEach(v -> {
            if (v.isSecret()) {
                v.setVariableValue("********");
            }
        });
        return ResponseEntity.ok(vars);
    }

    @PostMapping("/{executionId}")
    public ResponseEntity<WorkflowVariable> setVariable(@PathVariable UUID executionId, @RequestBody WorkflowVariable variable) {
        return executionRepository.findById(executionId).map(exec -> {
            WorkflowVariable existing = variableRepository.findByWorkflowExecutionIdAndVariableKey(executionId, variable.getVariableKey()).orElse(new WorkflowVariable());
            existing.setWorkflowExecution(exec);
            existing.setVariableKey(variable.getVariableKey());
            existing.setVariableValue(variable.getVariableValue());
            existing.setVariableType(variable.getVariableType());
            existing.setSecret(variable.isSecret());
            return ResponseEntity.ok(variableRepository.save(existing));
        }).orElse(ResponseEntity.notFound().build());
    }
}
