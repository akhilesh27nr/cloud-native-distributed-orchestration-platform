package com.platform.controlplane.api;

import com.platform.controlplane.domain.Tenant;
import com.platform.controlplane.repository.TenantRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import com.platform.controlplane.security.audit.AuditLog;

import java.time.OffsetDateTime;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/tenants")
@PreAuthorize("hasAnyRole('SUPER_ADMIN', 'PLATFORM_ADMIN')")
public class TenantApiController {

    @Autowired
    private TenantRepository tenantRepository;

    @GetMapping
    public ResponseEntity<?> getTenants(@RequestParam(defaultValue = "0") int page, 
                                        @RequestParam(defaultValue = "20") int size) {
        Page<Tenant> tenants = tenantRepository.findAll(PageRequest.of(page, size, Sort.by("createdAt").descending()));
        
        return ResponseEntity.ok(Map.of(
            "items", tenants.getContent(),
            "totalItems", tenants.getTotalElements(),
            "totalPages", tenants.getTotalPages()
        ));
    }

    @PostMapping
    @AuditLog(action = "CREATE_TENANT", resourceType = "TENANT")
    public ResponseEntity<?> createTenant(@RequestBody Tenant request) {
        if (request.getId() == null) {
            request.setId(UUID.randomUUID());
        }
        if (request.getCreatedAt() == null) {
            request.setCreatedAt(OffsetDateTime.now());
        }
        request.setUpdatedAt(OffsetDateTime.now());
        if (request.getStatus() == null) {
            request.setStatus("ACTIVE");
        }
        
        Tenant saved = tenantRepository.save(request);
        return ResponseEntity.ok(saved);
    }

    @PutMapping("/{id}")
    @AuditLog(action = "UPDATE_TENANT", resourceType = "TENANT", resourceIdParam = "id")
    public ResponseEntity<?> updateTenant(@PathVariable UUID id, @RequestBody Tenant request) {
        return tenantRepository.findById(id).map(tenant -> {
            tenant.setDisplayName(request.getDisplayName());
            tenant.setStatus(request.getStatus());
            tenant.setHomeRegion(request.getHomeRegion());
            tenant.setAssignedCell(request.getAssignedCell());
            tenant.setUpdatedAt(OffsetDateTime.now());
            Tenant updated = tenantRepository.save(tenant);
            return ResponseEntity.ok(updated);
        }).orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    @AuditLog(action = "DISABLE_TENANT", resourceType = "TENANT", resourceIdParam = "id")
    public ResponseEntity<?> disableTenant(@PathVariable UUID id) {
        return tenantRepository.findById(id).map(tenant -> {
            tenant.setStatus("DISABLED");
            tenant.setUpdatedAt(OffsetDateTime.now());
            Tenant updated = tenantRepository.save(tenant);
            return ResponseEntity.ok(updated);
        }).orElse(ResponseEntity.notFound().build());
    }
}
