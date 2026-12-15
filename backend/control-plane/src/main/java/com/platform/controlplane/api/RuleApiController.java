package com.platform.controlplane.api;

import com.platform.controlplane.domain.BusinessRule;
import com.platform.controlplane.repository.BusinessRuleRepository;
import com.platform.controlplane.service.RuleEngineService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/intelligence/rules")
@PreAuthorize("hasAnyRole('OPERATOR', 'PLATFORM_ADMIN')")
public class RuleApiController {

    private final BusinessRuleRepository ruleRepository;
    private final RuleEngineService ruleEngineService;

    public RuleApiController(BusinessRuleRepository ruleRepository, RuleEngineService ruleEngineService) {
        this.ruleRepository = ruleRepository;
        this.ruleEngineService = ruleEngineService;
    }

    @GetMapping
    public ResponseEntity<List<BusinessRule>> getRules() {
        return ResponseEntity.ok(ruleRepository.findAll());
    }

    @PostMapping
    public ResponseEntity<BusinessRule> createRule(@RequestBody BusinessRule rule) {
        // Validation of SpEL expression could be added here
        return ResponseEntity.ok(ruleRepository.save(rule));
    }

    @PostMapping("/test")
    public ResponseEntity<List<BusinessRule>> testRules(@RequestBody Map<String, Object> request) {
        UUID tenantId = request.containsKey("tenantId") ? UUID.fromString((String) request.get("tenantId")) : null;
        String payload = (String) request.get("payload");
        
        List<BusinessRule> triggered = ruleEngineService.evaluateRules(tenantId, payload);
        return ResponseEntity.ok(triggered);
    }
}
