package com.platform.controlplane.api;

import com.platform.controlplane.domain.ChangeRequest;
import com.platform.controlplane.domain.DataExport;
import com.platform.controlplane.repository.ChangeRequestRepository;
import com.platform.controlplane.repository.DataExportRepository;
import com.platform.controlplane.security.TenantContext;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.security.core.context.SecurityContextHolder;
import com.platform.controlplane.security.audit.AuditLog;

import java.time.OffsetDateTime;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/governance")
@PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'AUDITOR', 'OPERATOR')")
public class GovernanceApiController {

    @Autowired
    private ChangeRequestRepository changeRequestRepository;

    @Autowired
    private DataExportRepository dataExportRepository;

    // --- Approvals / Change Requests ---

    @GetMapping("/requests")
    public ResponseEntity<?> getChangeRequests(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String status) {
            
        UUID tenantId = TenantContext.getTenantId();
        Page<ChangeRequest> requests;
        
        if (status != null && !status.isEmpty()) {
            requests = changeRequestRepository.findByTenantIdAndStatus(tenantId, status, PageRequest.of(page, size, Sort.by("createdAt").descending()));
        } else {
            requests = changeRequestRepository.findByTenantId(tenantId, PageRequest.of(page, size, Sort.by("createdAt").descending()));
        }

        return ResponseEntity.ok(Map.of(
                "items", requests.getContent(),
                "totalItems", requests.getTotalElements(),
                "totalPages", requests.getTotalPages()
        ));
    }

    @PostMapping("/requests")
    @AuditLog(action = "CREATE_CHANGE_REQUEST", resourceType = "Governance")
    public ResponseEntity<?> createChangeRequest(@RequestBody ChangeRequest req) {
        req.setTenantId(TenantContext.getTenantId());
        req.setRequesterSubject(SecurityContextHolder.getContext().getAuthentication().getName());
        req.setStatus("PENDING");
        req.setCreatedAt(OffsetDateTime.now());
        
        ChangeRequest saved = changeRequestRepository.save(req);
        return ResponseEntity.ok(saved);
    }

    @PostMapping("/requests/{id}/approve")
    @PreAuthorize("hasRole('PLATFORM_ADMIN')")
    @AuditLog(action = "APPROVE_CHANGE_REQUEST", resourceType = "Governance")
    public ResponseEntity<?> approveRequest(@PathVariable UUID id) {
        ChangeRequest req = changeRequestRepository.findById(id).orElseThrow();
        req.setStatus("APPROVED");
        req.setReviewerSubject(SecurityContextHolder.getContext().getAuthentication().getName());
        req.setUpdatedAt(OffsetDateTime.now());
        changeRequestRepository.save(req);
        return ResponseEntity.ok(req);
    }

    @PostMapping("/requests/{id}/reject")
    @PreAuthorize("hasRole('PLATFORM_ADMIN')")
    @AuditLog(action = "REJECT_CHANGE_REQUEST", resourceType = "Governance")
    public ResponseEntity<?> rejectRequest(@PathVariable UUID id) {
        ChangeRequest req = changeRequestRepository.findById(id).orElseThrow();
        req.setStatus("REJECTED");
        req.setReviewerSubject(SecurityContextHolder.getContext().getAuthentication().getName());
        req.setUpdatedAt(OffsetDateTime.now());
        changeRequestRepository.save(req);
        return ResponseEntity.ok(req);
    }

    // --- Data Exports ---

    @GetMapping("/exports")
    public ResponseEntity<?> getDataExports(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
            
        UUID tenantId = TenantContext.getTenantId();
        Page<DataExport> exports = dataExportRepository.findByTenantId(tenantId, PageRequest.of(page, size, Sort.by("createdAt").descending()));

        return ResponseEntity.ok(Map.of(
                "items", exports.getContent(),
                "totalItems", exports.getTotalElements(),
                "totalPages", exports.getTotalPages()
        ));
    }

    @PostMapping("/exports")
    @AuditLog(action = "CREATE_DATA_EXPORT", resourceType = "Governance")
    public ResponseEntity<?> createDataExport(@RequestBody DataExport export) {
        export.setTenantId(TenantContext.getTenantId());
        export.setRequesterSubject(SecurityContextHolder.getContext().getAuthentication().getName());
        export.setStatus("REQUESTED");
        export.setCreatedAt(OffsetDateTime.now());
        
        // Mock processing logic
        export.setFileUrl("/downloads/export-" + export.getId() + ".csv");
        export.setStatus("COMPLETED");
        export.setExpiresAt(OffsetDateTime.now().plusDays(7));
        
        DataExport saved = dataExportRepository.save(export);
        return ResponseEntity.ok(saved);
    }
}
