package com.platform.controlplane.api;

import com.platform.controlplane.domain.AutomationAction;
import com.platform.controlplane.domain.AutomationAudit;
import com.platform.controlplane.repository.AutomationActionRepository;
import com.platform.controlplane.repository.AutomationAuditRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/intelligence/automation")
@PreAuthorize("hasAnyRole('PLATFORM_ADMIN')")
public class AutomationApiController {

    private final AutomationActionRepository actionRepository;
    private final AutomationAuditRepository auditRepository;

    public AutomationApiController(AutomationActionRepository actionRepository, AutomationAuditRepository auditRepository) {
        this.actionRepository = actionRepository;
        this.auditRepository = auditRepository;
    }

    @GetMapping("/actions")
    public ResponseEntity<List<AutomationAction>> getActions() {
        return ResponseEntity.ok(actionRepository.findAll());
    }

    @PostMapping("/actions")
    public ResponseEntity<AutomationAction> createAction(@RequestBody AutomationAction action) {
        return ResponseEntity.ok(actionRepository.save(action));
    }

    @PostMapping("/actions/{id}/trigger")
    public ResponseEntity<AutomationAudit> triggerAction(@PathVariable UUID id, @RequestBody(required = false) Map<String, Object> params) {
        return actionRepository.findById(id).map(action -> {
            // Simulated execution of the automation (e.g., Restart Workers, Clear Queue)
            AutomationAudit audit = new AutomationAudit();
            audit.setAutomationAction(action);
            audit.setTriggeredBy(getCurrentUser());
            audit.setExecutionStatus("SUCCEEDED");
            audit.setExecutionResult("Action '" + action.getName() + "' executed successfully.");
            return ResponseEntity.ok(auditRepository.save(audit));
        }).orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/actions/{id}/audits")
    public ResponseEntity<List<AutomationAudit>> getAudits(@PathVariable UUID id) {
        return ResponseEntity.ok(auditRepository.findByAutomationActionIdOrderByCreatedAtDesc(id));
    }

    private String getCurrentUser() {
        try { return SecurityContextHolder.getContext().getAuthentication().getName(); }
        catch (Exception e) { return "system"; }
    }
}
