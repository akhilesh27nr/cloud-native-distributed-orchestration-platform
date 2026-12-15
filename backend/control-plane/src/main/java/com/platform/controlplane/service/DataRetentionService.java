package com.platform.controlplane.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.util.UUID;

@Service
public class DataRetentionService {

    private static final Logger log = LoggerFactory.getLogger(DataRetentionService.class);

    @Autowired
    private JdbcTemplate jdbcTemplate;

    /**
     * Scheduled job to enforce data retention policies.
     * Runs every day at 2 AM.
     */
    @Scheduled(cron = "0 0 2 * * ?")
    public void enforceRetentionPolicies() {
        log.info("Starting data retention cleanup job...");

        // Note: For audit_events, we set the cleanup mode to true before executing delete
        // to bypass the audit_immutability_trigger which normally prevents deletions.
        try {
            jdbcTemplate.execute("SET LOCAL platform.audit_cleanup_mode = 'true'");
            
            // Delete audit events older than 90 days
            int auditDeleted = jdbcTemplate.update(
                "DELETE FROM audit_events WHERE created_at < NOW() - INTERVAL '90 days'"
            );
            log.info("Deleted {} expired audit events.", auditDeleted);
            
            // Delete task executions older than 30 days
            int taskDeleted = jdbcTemplate.update(
                "DELETE FROM task_executions WHERE queued_at < NOW() - INTERVAL '30 days'"
            );
            log.info("Deleted {} expired task executions.", taskDeleted);
            
            // Delete workflow executions older than 30 days
            int workflowDeleted = jdbcTemplate.update(
                "DELETE FROM workflow_executions WHERE created_at < NOW() - INTERVAL '30 days'"
            );
            log.info("Deleted {} expired workflow executions.", workflowDeleted);

        } catch (Exception e) {
            log.error("Error during data retention cleanup", e);
        }
    }
}
