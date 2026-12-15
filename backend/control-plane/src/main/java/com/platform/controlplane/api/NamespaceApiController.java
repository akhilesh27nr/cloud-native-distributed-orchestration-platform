package com.platform.controlplane.api;

import com.platform.controlplane.domain.Namespace;
import com.platform.controlplane.repository.NamespaceRepository;
import com.platform.controlplane.security.TenantContext;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.http.CacheControl;
import jakarta.validation.Valid;

import java.time.OffsetDateTime;
import java.util.concurrent.TimeUnit;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/namespaces")
@PreAuthorize("hasAnyRole('VIEWER', 'OPERATOR', 'PLATFORM_ADMIN', 'SUPER_ADMIN')")
public class NamespaceApiController {

    @Autowired
    private NamespaceRepository namespaceRepository;

    @GetMapping
    public ResponseEntity<?> getNamespaces(
            @RequestParam(required = false) Integer page, 
            @RequestParam(required = false) Integer size) {
        UUID tenantId = TenantContext.getTenantId();
        if (page == null && size == null) {
            return ResponseEntity.ok(tenantId != null ? namespaceRepository.findByTenantId(tenantId) : namespaceRepository.findAll());
        }
        int p = page != null ? page : 0;
        int s = size != null ? size : 20;
        PageRequest pageReq = PageRequest.of(p, s, Sort.by("createdAt").descending());
        Page<Namespace> namespaces = tenantId != null
                ? namespaceRepository.findByTenantId(tenantId, pageReq)
                : namespaceRepository.findAll(pageReq);

        return ResponseEntity.ok()
            .cacheControl(CacheControl.maxAge(10, TimeUnit.MINUTES).cachePrivate())
            .body(Map.of(
                "items", namespaces.getContent(),
                "totalItems", namespaces.getTotalElements(),
                "totalPages", namespaces.getTotalPages()
            ));
    }

    @PreAuthorize("hasAnyRole('OPERATOR', 'PLATFORM_ADMIN', 'SUPER_ADMIN')")
    @PostMapping
    @CacheEvict(value = "platform-metadata", allEntries = true)
    public ResponseEntity<?> createNamespace(@Valid @RequestBody Namespace request) {
        if (request.getId() == null) {
            request.setId(UUID.randomUUID());
        }
        if (request.getCreatedAt() == null) {
            request.setCreatedAt(OffsetDateTime.now());
        }
        request.setUpdatedAt(OffsetDateTime.now());
        request.setTenantId(TenantContext.getTenantId());
        
        Namespace saved = namespaceRepository.save(request);
        return ResponseEntity.ok(saved);
    }

    @PreAuthorize("hasAnyRole('OPERATOR', 'PLATFORM_ADMIN', 'SUPER_ADMIN')")
    @PutMapping("/{id}")
    @CacheEvict(value = "platform-metadata", allEntries = true)
    public ResponseEntity<?> updateNamespace(@PathVariable UUID id, @Valid @RequestBody Namespace request) {
        UUID tenantId = TenantContext.getTenantId();
        return (tenantId != null ? namespaceRepository.findByIdAndTenantId(id, tenantId) : namespaceRepository.findById(id))
            .map(namespace -> {
                namespace.setName(request.getName());
                namespace.setDescription(request.getDescription());
                namespace.setEnabled(request.isEnabled());
                namespace.setUpdatedAt(OffsetDateTime.now());
                Namespace updated = namespaceRepository.save(namespace);
                return ResponseEntity.ok(updated);
            }).orElse(ResponseEntity.notFound().build());
    }

    @PreAuthorize("hasAnyRole('OPERATOR', 'PLATFORM_ADMIN', 'SUPER_ADMIN')")
    @DeleteMapping("/{id}")
    @CacheEvict(value = "platform-metadata", allEntries = true)
    public ResponseEntity<?> archiveNamespace(@PathVariable UUID id) {
        UUID tenantId = TenantContext.getTenantId();
        return (tenantId != null ? namespaceRepository.findByIdAndTenantId(id, tenantId) : namespaceRepository.findById(id))
            .map(namespace -> {
                namespace.setEnabled(false);
                namespace.setUpdatedAt(OffsetDateTime.now());
                Namespace updated = namespaceRepository.save(namespace);
                return ResponseEntity.ok(updated);
            }).orElse(ResponseEntity.notFound().build());
    }
}
