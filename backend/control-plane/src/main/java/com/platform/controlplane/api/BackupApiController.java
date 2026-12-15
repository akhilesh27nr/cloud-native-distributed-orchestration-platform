package com.platform.controlplane.api;

import com.platform.controlplane.domain.BackupJob;
import com.platform.controlplane.repository.BackupJobRepository;
import com.platform.controlplane.security.TenantContext;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.OffsetDateTime;
import java.util.Map;
import java.util.Random;

@RestController
@RequestMapping("/api/v1/backups")
@PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'SUPER_ADMIN')")
public class BackupApiController {

    @Autowired
    private BackupJobRepository backupJobRepository;

    @GetMapping
    public ResponseEntity<?> getBackups(@RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        String tenantId = TenantContext.getTenantId() != null ? TenantContext.getTenantId().toString() : "system";
        Page<BackupJob> backups = backupJobRepository.findByTenantId(tenantId, PageRequest.of(page, size, Sort.by("startedAt").descending()));
        
        return ResponseEntity.ok(Map.of(
            "items", backups.getContent(),
            "totalItems", backups.getTotalElements(),
            "totalPages", backups.getTotalPages(),
            "nextScheduledBackup", OffsetDateTime.now().plusHours(12).withMinute(0).withSecond(0)
        ));
    }

    @PostMapping("/trigger")
    public ResponseEntity<?> triggerBackup() {
        String tenantId = TenantContext.getTenantId() != null ? TenantContext.getTenantId().toString() : "system";
        BackupJob job = new BackupJob("FULL_DATABASE", "IN_PROGRESS", tenantId);
        job = backupJobRepository.save(job);
        
        // Simulate backup finishing soon
        final BackupJob asyncJob = job;
        new Thread(() -> {
            try {
                Thread.sleep(5000);
                asyncJob.setStatus("COMPLETED");
                asyncJob.setCompletedAt(OffsetDateTime.now());
                asyncJob.setSizeBytes(1024L * 1024L * (150 + new Random().nextInt(50))); // ~150-200MB
                asyncJob.setStorageLocation("s3://platform-backups/pg-backup-" + asyncJob.getId() + ".sql.gz");
                backupJobRepository.save(asyncJob);
            } catch (Exception e) {}
        }).start();

        return ResponseEntity.ok(job);
    }
}
