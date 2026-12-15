package com.platform.controlplane.security.policy;

import com.platform.controlplane.security.TenantContext;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/admin/security/policies")
@PreAuthorize("hasRole('PLATFORM_ADMIN')")
public class SecurityPolicyController {

    private final SecurityPolicyRepository repository;

    public SecurityPolicyController(SecurityPolicyRepository repository) {
        this.repository = repository;
    }

    @GetMapping
    public List<SecurityPolicy> getPolicies() {
        return repository.findByTenantId(TenantContext.getTenantId() != null ? TenantContext.getTenantId().toString() : null);
    }

    @PostMapping
    public SecurityPolicy createPolicy(@RequestBody SecurityPolicy request) {
        request.setId(UUID.randomUUID().toString());
        request.setTenantId(TenantContext.getTenantId() != null ? TenantContext.getTenantId().toString() : null);
        request.setCreatedAt(Instant.now());
        request.setUpdatedAt(Instant.now());
        return repository.save(request);
    }

    @DeleteMapping("/{id}")
    public void deletePolicy(@PathVariable String id) {
        repository.deleteById(id);
    }
}
