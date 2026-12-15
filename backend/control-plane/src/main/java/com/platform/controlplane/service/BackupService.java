package com.platform.controlplane.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.platform.controlplane.domain.BackupRecord;
import com.platform.controlplane.domain.WorkflowExecution;
import com.platform.controlplane.repository.BackupRecordRepository;
import com.platform.controlplane.repository.WorkflowExecutionRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.io.File;
import java.io.FileOutputStream;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;

@Service
public class BackupService {

    private static final Logger log = LoggerFactory.getLogger(BackupService.class);
    
    private final BackupRecordRepository backupRecordRepository;
    private final WorkflowExecutionRepository workflowExecutionRepository;
    private final ObjectMapper objectMapper;

    public BackupService(BackupRecordRepository backupRecordRepository,
                         WorkflowExecutionRepository workflowExecutionRepository,
                         ObjectMapper objectMapper) {
        this.backupRecordRepository = backupRecordRepository;
        this.workflowExecutionRepository = workflowExecutionRepository;
        this.objectMapper = objectMapper;
    }

    public List<BackupRecord> getAllBackups() {
        return backupRecordRepository.findAll();
    }

    public BackupRecord triggerBackup(String type) {
        BackupRecord record = new BackupRecord();
        record.setId(UUID.randomUUID());
        record.setBackupType(type);
        record.setStatus("IN_PROGRESS");
        record.setStartedAt(OffsetDateTime.now());
        record = backupRecordRepository.save(record);

        final UUID recordId = record.getId();

        CompletableFuture.runAsync(() -> {
            try {
                long start = System.currentTimeMillis();
                
                // Simulate taking a backup by exporting workflows to JSON
                List<WorkflowExecution> executions = workflowExecutionRepository.findAll();
                File backupFile = new File("/tmp/backup_" + recordId + ".json");
                objectMapper.writeValue(new FileOutputStream(backupFile), executions);
                
                long duration = System.currentTimeMillis() - start;
                
                BackupRecord updated = backupRecordRepository.findById(recordId).orElseThrow();
                updated.setStatus("COMPLETED");
                updated.setCompletedAt(OffsetDateTime.now());
                updated.setDurationMs(duration);
                updated.setSizeBytes(backupFile.length());
                updated.setRetentionStatus("RETAINED");
                backupRecordRepository.save(updated);
                
                log.info("Backup {} completed successfully in {} ms", recordId, duration);
            } catch (Exception e) {
                log.error("Backup failed", e);
                BackupRecord failed = backupRecordRepository.findById(recordId).orElseThrow();
                failed.setStatus("FAILED");
                failed.setCompletedAt(OffsetDateTime.now());
                failed.setFailureReason(e.getMessage());
                backupRecordRepository.save(failed);
            }
        });

        return record;
    }
}
