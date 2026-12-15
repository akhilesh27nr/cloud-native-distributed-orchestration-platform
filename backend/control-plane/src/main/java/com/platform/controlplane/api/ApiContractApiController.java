package com.platform.controlplane.api;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.*;

@RestController
@RequestMapping("/api/v1/operations/api-contracts")
@PreAuthorize("hasAnyRole('OPERATOR', 'PLATFORM_ADMIN')")
public class ApiContractApiController {

    @GetMapping
    public ResponseEntity<Map<String, Object>> getContractStatus() {
        // Simulates contract testing outputs (e.g., from Pact or OpenAPI diffs)
        List<Map<String, Object>> endpoints = new ArrayList<>();
        endpoints.add(Map.of("path", "/api/v1/orders", "method", "POST", "status", "MATCH", "consumers", List.of("frontend-react", "mobile-ios")));
        endpoints.add(Map.of("path", "/api/v1/workflows/trigger", "method", "POST", "status", "MISMATCH", "consumers", List.of("frontend-react"), "issue", "Missing required field: idempotencyKey"));
        endpoints.add(Map.of("path", "/api/v1/users/profile", "method", "GET", "status", "DEPRECATED", "consumers", List.of("legacy-crm")));

        Map<String, Object> resp = new HashMap<>();
        resp.put("endpoints", endpoints);
        resp.put("mismatchCount", 1);
        resp.put("deprecatedInUse", 1);
        resp.put("coveragePercent", 92.5);

        return ResponseEntity.ok(resp);
    }
}
