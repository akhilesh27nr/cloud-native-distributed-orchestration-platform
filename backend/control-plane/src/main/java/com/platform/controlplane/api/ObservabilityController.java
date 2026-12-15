package com.platform.controlplane.api;

import com.platform.controlplane.domain.AlertRule;
import com.platform.controlplane.domain.EscalationPolicy;
import com.platform.controlplane.domain.IncidentTimelineEvent;
import com.platform.controlplane.domain.PlatformAlert;
import com.platform.controlplane.dto.DependencyMapDTO;
import com.platform.controlplane.dto.LogEntryDTO;
import com.platform.controlplane.dto.RcaResultDTO;
import com.platform.controlplane.repository.AlertRuleRepository;
import com.platform.controlplane.repository.EscalationPolicyRepository;
import com.platform.controlplane.security.TenantContext;
import com.platform.controlplane.service.IncidentService;
import com.platform.controlplane.service.ObservabilityService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/observability")
@PreAuthorize("hasAnyRole('VIEWER', 'OPERATOR', 'PLATFORM_ADMIN')")
public class ObservabilityController {

    private final IncidentService incidentService;
    private final ObservabilityService observabilityService;
    private final AlertRuleRepository alertRuleRepository;
    private final EscalationPolicyRepository escalationPolicyRepository;

    public ObservabilityController(IncidentService incidentService, 
                                   ObservabilityService observabilityService,
                                   AlertRuleRepository alertRuleRepository,
                                   EscalationPolicyRepository escalationPolicyRepository) {
        this.incidentService = incidentService;
        this.observabilityService = observabilityService;
        this.alertRuleRepository = alertRuleRepository;
        this.escalationPolicyRepository = escalationPolicyRepository;
    }

    // --- Incidents ---

    @GetMapping("/incidents")
    public ResponseEntity<List<PlatformAlert>> getIncidents(@RequestHeader(value = "X-Tenant-ID", required = false) String tenantId) {
        return ResponseEntity.ok(incidentService.getActiveIncidents(resolveAuthorizedTenantId(tenantId)));
    }

    @GetMapping("/incidents/{id}")
    public ResponseEntity<PlatformAlert> getIncident(@RequestHeader(value = "X-Tenant-ID", required = false) String tenantId, @PathVariable UUID id) {
        String activeTenant = resolveAuthorizedTenantId(tenantId);
        return incidentService.getIncident(id)
                .filter(alert -> activeTenant.equals(alert.getTenantId()))
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/incidents/{id}/timeline")
    public ResponseEntity<List<IncidentTimelineEvent>> getIncidentTimeline(@RequestHeader(value = "X-Tenant-ID", required = false) String tenantId, @PathVariable UUID id) {
        String activeTenant = resolveAuthorizedTenantId(tenantId);
        ensureIncidentBelongsToTenant(id, activeTenant);
        return ResponseEntity.ok(incidentService.getIncidentTimeline(id));
    }

    @PreAuthorize("hasAnyRole('OPERATOR', 'PLATFORM_ADMIN')")
    @PostMapping("/incidents/{id}/acknowledge")
    public ResponseEntity<PlatformAlert> acknowledgeIncident(
            @RequestHeader(value = "X-Tenant-ID", required = false) String tenantId,
            @PathVariable UUID id,
            @RequestBody(required = false) Map<String, String> payload) {
        String activeTenant = resolveAuthorizedTenantId(tenantId);
        ensureIncidentBelongsToTenant(id, activeTenant);
        String operatorId = (payload != null && payload.get("operatorId") != null && !payload.get("operatorId").isBlank())
                ? payload.get("operatorId")
                : getCurrentUser();
        return ResponseEntity.ok(incidentService.acknowledgeIncident(id, operatorId));
    }

    @PreAuthorize("hasAnyRole('OPERATOR', 'PLATFORM_ADMIN')")
    @PostMapping("/incidents/{id}/resolve")
    public ResponseEntity<PlatformAlert> resolveIncident(
            @RequestHeader(value = "X-Tenant-ID", required = false) String tenantId,
            @PathVariable UUID id,
            @RequestBody(required = false) Map<String, String> payload) {
        String activeTenant = resolveAuthorizedTenantId(tenantId);
        ensureIncidentBelongsToTenant(id, activeTenant);
        String operatorId = (payload != null && payload.get("operatorId") != null && !payload.get("operatorId").isBlank())
                ? payload.get("operatorId")
                : getCurrentUser();
        String notes = payload != null ? payload.getOrDefault("resolutionNotes", "") : "";
        return ResponseEntity.ok(incidentService.resolveIncident(id, operatorId, notes));
    }

    @PreAuthorize("hasAnyRole('OPERATOR', 'PLATFORM_ADMIN')")
    @PostMapping("/incidents/{id}/escalate")
    public ResponseEntity<PlatformAlert> escalateIncident(
            @RequestHeader(value = "X-Tenant-ID", required = false) String tenantId,
            @PathVariable UUID id,
            @RequestBody Map<String, Object> payload) {
        String activeTenant = resolveAuthorizedTenantId(tenantId);
        ensureIncidentBelongsToTenant(id, activeTenant);
        int newLevel = payload.get("level") instanceof Number n ? n.intValue() : 1;
        String assignTo = payload.get("assignTo") != null ? payload.get("assignTo").toString() : null;
        String reason = payload.get("reason") != null ? payload.get("reason").toString() : "Escalated by operator";
        return ResponseEntity.ok(incidentService.escalateIncident(id, newLevel, assignTo, reason));
    }

    @GetMapping("/incidents/{id}/rca")
    public ResponseEntity<RcaResultDTO> getIncidentRca(@RequestHeader(value = "X-Tenant-ID", required = false) String tenantId, @PathVariable UUID id) {
        String activeTenant = resolveAuthorizedTenantId(tenantId);
        ensureIncidentBelongsToTenant(id, activeTenant);
        return ResponseEntity.ok(observabilityService.analyzeRootCause(activeTenant, id));
    }

    // --- Dependency Map ---

    @GetMapping("/dependencies")
    public ResponseEntity<DependencyMapDTO> getDependencyMap(@RequestHeader(value = "X-Tenant-ID", required = false) String tenantId) {
        return ResponseEntity.ok(observabilityService.getDependencyMap(resolveAuthorizedTenantId(tenantId)));
    }

    // --- Logs ---

    @GetMapping("/logs")
    public ResponseEntity<List<LogEntryDTO>> searchLogs(
            @RequestHeader(value = "X-Tenant-ID", required = false) String tenantId,
            @RequestParam(required = false) String query,
            @RequestParam(required = false) String service,
            @RequestParam(required = false) String level,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime to) {

        return ResponseEntity.ok(observabilityService.searchLogs(resolveAuthorizedTenantId(tenantId), query, service, level, from, to));
    }

    // --- Alert Rules ---

    @GetMapping("/alerts/rules")
    public ResponseEntity<List<AlertRule>> getAlertRules(@RequestHeader(value = "X-Tenant-ID", required = false) String tenantId) {
        return ResponseEntity.ok(alertRuleRepository.findByTenantId(resolveAuthorizedTenantId(tenantId)));
    }

    @PreAuthorize("hasAnyRole('OPERATOR', 'PLATFORM_ADMIN')")
    @PostMapping("/alerts/rules")
    public ResponseEntity<AlertRule> createAlertRule(@RequestHeader(value = "X-Tenant-ID", required = false) String tenantId, @RequestBody AlertRule rule) {
        String activeTenant = resolveAuthorizedTenantId(tenantId);
        if (rule.getName() == null || rule.getName().isBlank() || rule.getMetricType() == null || rule.getMetricType().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Alert rule name and metricType are required");
        }
        AlertRule toSave = new AlertRule(activeTenant, rule.getName(), rule.getMetricType(),
                                         rule.getThreshold() != null ? rule.getThreshold() : 1.0,
                                         rule.getWindowSeconds() != null ? rule.getWindowSeconds() : 60,
                                         rule.getCooldownMinutes() != null ? rule.getCooldownMinutes() : 5,
                                         rule.getSeverity() != null ? rule.getSeverity() : "MEDIUM");
        return ResponseEntity.ok(alertRuleRepository.save(toSave));
    }

    @PreAuthorize("hasAnyRole('OPERATOR', 'PLATFORM_ADMIN')")
    @PutMapping("/alerts/rules/{id}/toggle")
    public ResponseEntity<AlertRule> toggleAlertRule(
            @RequestHeader(value = "X-Tenant-ID", required = false) String tenantId,
            @PathVariable UUID id,
            @RequestBody Map<String, Boolean> payload) {
        String activeTenant = resolveAuthorizedTenantId(tenantId);
        AlertRule rule = alertRuleRepository.findById(id)
                .filter(r -> activeTenant.equals(r.getTenantId()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Alert rule not found"));
        boolean enabled = payload != null && payload.get("enabled") != null
                ? payload.get("enabled")
                : !Boolean.TRUE.equals(rule.getEnabled());
        rule.setEnabled(enabled);
        return ResponseEntity.ok(alertRuleRepository.save(rule));
    }

    // --- Escalation Policies ---

    @GetMapping("/escalation/policies")
    public ResponseEntity<List<EscalationPolicy>> getEscalationPolicies(@RequestHeader(value = "X-Tenant-ID", required = false) String tenantId) {
        return ResponseEntity.ok(escalationPolicyRepository.findByTenantIdOrderByLevelAsc(resolveAuthorizedTenantId(tenantId)));
    }

    @PreAuthorize("hasAnyRole('OPERATOR', 'PLATFORM_ADMIN')")
    @PostMapping("/escalation/policies")
    public ResponseEntity<EscalationPolicy> createEscalationPolicy(@RequestHeader(value = "X-Tenant-ID", required = false) String tenantId, @RequestBody EscalationPolicy policy) {
        String activeTenant = resolveAuthorizedTenantId(tenantId);
        EscalationPolicy toSave = new EscalationPolicy(activeTenant, policy.getLevel(), policy.getTimeoutMinutes(),
                                                       policy.getTargetType(), policy.getTargetValue());
        return ResponseEntity.ok(escalationPolicyRepository.save(toSave));
    }

    private String resolveAuthorizedTenantId(String headerTenantId) {
        UUID ctxTenant = TenantContext.getTenantId();
        String resolved = ctxTenant != null ? ctxTenant.toString() : null;
        if (headerTenantId != null && !headerTenantId.isBlank() && resolved != null && !headerTenantId.trim().equals(resolved)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "X-Tenant-ID does not match active tenant context");
        }
        return resolved != null ? resolved : (headerTenantId != null ? headerTenantId.trim() : "11111111-1111-1111-1111-111111111111");
    }

    private void ensureIncidentBelongsToTenant(UUID id, String activeTenant) {
        PlatformAlert alert = incidentService.getIncident(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Incident not found"));
        if (!activeTenant.equals(alert.getTenantId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Incident belongs to another tenant");
        }
    }

    private String getCurrentUser() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        return auth != null && auth.getName() != null ? auth.getName() : "operator";
    }
}
