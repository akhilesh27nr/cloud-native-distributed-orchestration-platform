package com.platform.controlplane.security.apikey;

import com.platform.controlplane.security.TenantContext;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/admin/apikeys")
@PreAuthorize("hasRole('PLATFORM_ADMIN')")
public class ApiKeyController {

    private final ApiKeyService apiKeyService;

    public ApiKeyController(ApiKeyService apiKeyService) {
        this.apiKeyService = apiKeyService;
    }

    @GetMapping
    public List<ApiKey> getApiKeys() {
        return apiKeyService.getApiKeys(TenantContext.getTenantId() != null ? TenantContext.getTenantId().toString() : null);
    }

    @PostMapping
    public Map<String, String> generateKey(@RequestBody Map<String, String> request) {
        String name = request.get("name");
        String scopes = request.get("scopes");
        String key = apiKeyService.generateKey(name, TenantContext.getTenantId() != null ? TenantContext.getTenantId().toString() : null, request.get("namespaceId"), scopes, "admin");
        return Map.of("key", key);
    }

    @DeleteMapping("/{id}")
    public void revokeKey(@PathVariable String id) {
        apiKeyService.revokeKey(id);
    }
}
