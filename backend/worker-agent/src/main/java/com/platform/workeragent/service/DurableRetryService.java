package com.platform.workeragent.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.platform.workeragent.client.ControlPlaneClient;
import com.platform.workeragent.client.ControlPlaneClient.TaskResultReport;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import jakarta.annotation.PostConstruct;
import jakarta.annotation.PreDestroy;
import java.io.File;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class DurableRetryService {
    private static final Logger log = LoggerFactory.getLogger(DurableRetryService.class);

    private final ControlPlaneClient controlPlaneClient;
    private final ObjectMapper objectMapper;
    private final WorkerRegistrationService registrationService;
    private final Map<UUID, PendingReport> pendingReports = new ConcurrentHashMap<>();

    @Value("${platform.worker.data-dir:data}")
    private String dataDir;

    private File pendingReportsFile;

    public DurableRetryService(ControlPlaneClient controlPlaneClient, ObjectMapper objectMapper, WorkerRegistrationService registrationService) {
        this.controlPlaneClient = controlPlaneClient;
        this.objectMapper = objectMapper;
        this.registrationService = registrationService;
    }

    public static class PendingReport {
        public UUID executionId;
        public TaskResultReport report;
        public int retryCount = 0;
        public long nextRetryTime = 0;
        public PendingReport() {}
        public PendingReport(UUID executionId, TaskResultReport report) {
            this.executionId = executionId;
            this.report = report;
        }
    }

    @PostConstruct
    public void init() {
        File dir = new File(dataDir);
        if (!dir.exists()) {
            dir.mkdirs();
        }
        pendingReportsFile = new File(dir, "pending_reports.json");
        loadPendingReports();
    }

    @PreDestroy
    public void shutdown() {
        savePendingReports();
    }

    public void submitReport(UUID executionId, TaskResultReport report) {
        try {
            controlPlaneClient.reportCompleted(executionId, report);
            log.info("Task execution {} finished and reported successfully.", executionId);
            registrationService.decrementActiveTasks();
        } catch (org.springframework.web.client.HttpClientErrorException.Conflict e) {
            log.warn("Task execution {} report rejected as conflict. Won't retry.", executionId);
            registrationService.decrementActiveTasks();
        } catch (org.springframework.web.client.HttpClientErrorException e) {
            if (e.getStatusCode().is4xxClientError()) {
                log.error("Task execution {} report rejected with client error {}. Won't retry.", executionId, e.getStatusCode());
                registrationService.decrementActiveTasks();
            } else {
                queueForRetry(executionId, report);
            }
        } catch (Exception e) {
            log.warn("Failed to report task completion for {}: {}. Queuing for retry.", executionId, e.getMessage());
            queueForRetry(executionId, report);
        }
    }

    private void queueForRetry(UUID executionId, TaskResultReport report) {
        PendingReport pending = new PendingReport(executionId, report);
        pending.nextRetryTime = System.currentTimeMillis() + 5000; // First retry in 5s
        pendingReports.put(executionId, pending);
        savePendingReports();
    }

    @Scheduled(fixedDelay = 5000)
    public void processPendingReports() {
        if (pendingReports.isEmpty()) {
            return;
        }

        long now = System.currentTimeMillis();
        boolean changed = false;
        
        for (Map.Entry<UUID, PendingReport> entry : pendingReports.entrySet()) {
            UUID executionId = entry.getKey();
            PendingReport pending = entry.getValue();

            if (now >= pending.nextRetryTime) {
                try {
                    log.info("Retrying report completion for {}", executionId);
                    controlPlaneClient.reportCompleted(executionId, pending.report);
                    log.info("Retry successful for {}", executionId);
                    pendingReports.remove(executionId);
                    registrationService.decrementActiveTasks();
                    changed = true;
                } catch (org.springframework.web.client.HttpClientErrorException.Conflict e) {
                    log.warn("Retry rejected as conflict for {}. Discarding.", executionId);
                    pendingReports.remove(executionId);
                    registrationService.decrementActiveTasks();
                    changed = true;
                } catch (org.springframework.web.client.HttpClientErrorException e) {
                    if (e.getStatusCode().is4xxClientError()) {
                        log.error("Retry rejected with client error {} for {}. Discarding.", e.getStatusCode(), executionId);
                        pendingReports.remove(executionId);
                        registrationService.decrementActiveTasks();
                        changed = true;
                    } else {
                        scheduleNextRetry(pending);
                        changed = true;
                    }
                } catch (Exception e) {
                    log.warn("Retry failed for {}: {}", executionId, e.getMessage());
                    scheduleNextRetry(pending);
                    changed = true;
                }
            }
        }

        if (changed) {
            savePendingReports();
        }
    }

    private void scheduleNextRetry(PendingReport pending) {
        pending.retryCount++;
        long baseBackoff = 5000L * (long) Math.pow(2, Math.min(pending.retryCount, 8)); // Max backoff ~21 minutes
        long jitter = (long) (baseBackoff * 0.2 * (Math.random() - 0.5)); // +/- 10% jitter
        pending.nextRetryTime = System.currentTimeMillis() + baseBackoff + jitter;
    }

    private synchronized void loadPendingReports() {
        if (pendingReportsFile.exists()) {
            try {
                List<PendingReport> list = objectMapper.readValue(pendingReportsFile, new TypeReference<List<PendingReport>>() {});
                for (PendingReport p : list) {
                    pendingReports.put(p.executionId, p);
                }
                log.info("Loaded {} pending reports from disk", list.size());
            } catch (Exception e) {
                log.error("Failed to load pending reports", e);
            }
        }
    }

    private synchronized void savePendingReports() {
        try {
            List<PendingReport> list = new ArrayList<>(pendingReports.values());
            objectMapper.writeValue(pendingReportsFile, list);
        } catch (Exception e) {
            log.error("Failed to save pending reports", e);
        }
    }
}
