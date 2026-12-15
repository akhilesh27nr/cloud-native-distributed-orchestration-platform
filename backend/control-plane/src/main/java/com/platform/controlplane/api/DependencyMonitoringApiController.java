package com.platform.controlplane.api;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.*;

@RestController
@RequestMapping("/api/v1/operations/dependencies")
@PreAuthorize("hasAnyRole('OPERATOR', 'PLATFORM_ADMIN')")
public class DependencyMonitoringApiController {

    @GetMapping
    public ResponseEntity<Map<String, Object>> getDependencies() {
        // In a real app, this reads from CycloneDX/SPDX SBOMs or Dependabot APIs
        List<Map<String, Object>> deps = new ArrayList<>();
        deps.add(Map.of("name", "spring-boot-starter-web", "currentVersion", "3.1.2", "latestVersion", "3.2.0", "license", "Apache-2.0", "vulnerabilities", 0));
        deps.add(Map.of("name", "jackson-databind", "currentVersion", "2.14.0", "latestVersion", "2.15.2", "license", "Apache-2.0", "vulnerabilities", 1, "severity", "HIGH"));
        deps.add(Map.of("name", "postgresql", "currentVersion", "42.6.0", "latestVersion", "42.6.0", "license", "BSD", "vulnerabilities", 0));
        deps.add(Map.of("name", "react", "currentVersion", "18.2.0", "latestVersion", "18.2.0", "license", "MIT", "vulnerabilities", 0));

        Map<String, Object> resp = new HashMap<>();
        resp.put("dependencies", deps);
        resp.put("vulnerableCount", 1);
        resp.put("outdatedCount", 2);

        return ResponseEntity.ok(resp);
    }
}
