package com.platform.controlplane.api;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.*;

@RestController
@RequestMapping("/api/v1/security/secrets")
@PreAuthorize("hasRole('PLATFORM_ADMIN')")
public class SecretsMonitoringApiController {

    @GetMapping
    public ResponseEntity<Map<String, Object>> getSecretsStatus() {
        // In a real environment, this queries Vault/AWS Secrets Manager/K8s Secrets metadata
        List<Map<String, Object>> secrets = new ArrayList<>();
        secrets.add(Map.of("name", "db-credentials", "type", "DATABASE", "status", "VALID", "expiresInDays", 180, "lastRotated", "2026-01-01"));
        secrets.add(Map.of("name", "stripe-api-key", "type", "API_KEY", "status", "EXPIRING_SOON", "expiresInDays", 12, "lastRotated", "2025-06-01"));
        secrets.add(Map.of("name", "rabbitmq-tls-cert", "type", "CERTIFICATE", "status", "VALID", "expiresInDays", 45, "lastRotated", "2025-11-01"));
        secrets.add(Map.of("name", "sendgrid-api-key", "type", "API_KEY", "status", "EXPIRED", "expiresInDays", -5, "lastRotated", "2025-02-01"));

        Map<String, Object> summary = new HashMap<>();
        summary.put("totalSecrets", secrets.size());
        summary.put("expiringSoonCount", 1);
        summary.put("expiredCount", 1);
        summary.put("secrets", secrets);

        return ResponseEntity.ok(summary);
    }
}
