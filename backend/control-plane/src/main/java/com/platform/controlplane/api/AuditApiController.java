package com.platform.controlplane.api;

import com.platform.controlplane.domain.AuditEvent;
import com.platform.controlplane.repository.AuditEventRepository;
import com.platform.controlplane.security.TenantContext;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import org.springframework.data.jpa.domain.Specification;
import jakarta.persistence.criteria.Predicate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.time.OffsetDateTime;
import java.time.format.DateTimeFormatter;

@RestController
@RequestMapping("/api/v1/audit")
@PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'AUDITOR')")
public class AuditApiController {

    @Autowired
    private AuditEventRepository auditEventRepository;

    @GetMapping
    public ResponseEntity<?> getAuditEvents(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size,
            @RequestParam(required = false) String actor,
            @RequestParam(required = false) String action,
            @RequestParam(required = false) String outcome,
            @RequestParam(required = false) String entityType,
            @RequestParam(required = false) String correlationId,
            @RequestParam(required = false) String from,
            @RequestParam(required = false) String to) {
            
        UUID tenantId = TenantContext.getTenantId();
        
        Specification<AuditEvent> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.equal(root.get("tenantId"), tenantId));
            
            if (actor != null && !actor.isEmpty()) {
                predicates.add(cb.like(cb.lower(root.get("actorSubject")), "%" + actor.toLowerCase() + "%"));
            }
            if (action != null && !action.isEmpty()) {
                predicates.add(cb.equal(root.get("action"), action));
            }
            if (outcome != null && !outcome.isEmpty()) {
                predicates.add(cb.equal(root.get("outcome"), outcome));
            }
            if (entityType != null && !entityType.isEmpty()) {
                predicates.add(cb.equal(root.get("entityType"), entityType));
            }
            if (correlationId != null && !correlationId.isEmpty()) {
                predicates.add(cb.equal(root.get("correlationId"), correlationId));
            }
            if (from != null && !from.isEmpty()) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("createdAt"), OffsetDateTime.parse(from, DateTimeFormatter.ISO_DATE_TIME)));
            }
            if (to != null && !to.isEmpty()) {
                predicates.add(cb.lessThanOrEqualTo(root.get("createdAt"), OffsetDateTime.parse(to, DateTimeFormatter.ISO_DATE_TIME)));
            }
            
            return cb.and(predicates.toArray(new Predicate[0]));
        };

        Page<AuditEvent> events = auditEventRepository.findAll(spec, PageRequest.of(page, size, Sort.by("createdAt").descending()));

        return ResponseEntity.ok(Map.of(
                "items", events.getContent(),
                "totalItems", events.getTotalElements(),
                "totalPages", events.getTotalPages()
        ));
    }

    @GetMapping("/metrics")
    public ResponseEntity<?> getAuditMetrics() {
        UUID tenantId = TenantContext.getTenantId();
        
        long authEvents = auditEventRepository.count((root, query, cb) -> cb.and(cb.equal(root.get("tenantId"), tenantId), cb.like(root.get("action"), "%LOGIN%")));
        long failedAccess = auditEventRepository.count((root, query, cb) -> cb.and(cb.equal(root.get("tenantId"), tenantId), cb.equal(root.get("outcome"), "FAILURE")));
        long permissionChanges = auditEventRepository.count((root, query, cb) -> cb.and(cb.equal(root.get("tenantId"), tenantId), cb.like(root.get("action"), "%PERMISSION%")));
        long configChanges = auditEventRepository.count((root, query, cb) -> cb.and(cb.equal(root.get("tenantId"), tenantId), cb.like(root.get("action"), "%CONFIG%")));
        long exportActivity = auditEventRepository.count((root, query, cb) -> cb.and(cb.equal(root.get("tenantId"), tenantId), cb.like(root.get("action"), "%EXPORT%")));
        
        return ResponseEntity.ok(Map.of(
                "authEvents", authEvents,
                "failedAccess", failedAccess,
                "permissionChanges", permissionChanges,
                "configChanges", configChanges,
                "exportActivity", exportActivity
        ));
    }

    @GetMapping("/history/{entityType}/{entityId}")
    public ResponseEntity<?> getResourceHistory(
            @PathVariable String entityType,
            @PathVariable UUID entityId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        
        UUID tenantId = TenantContext.getTenantId();
        Page<AuditEvent> events = auditEventRepository.findByTenantIdAndEntityTypeAndEntityIdOrderByCreatedAtDesc(
                tenantId, entityType, entityId, PageRequest.of(page, size));
                
        return ResponseEntity.ok(Map.of(
                "items", events.getContent(),
                "totalItems", events.getTotalElements(),
                "totalPages", events.getTotalPages()
        ));
    }
}
