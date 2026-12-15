package com.platform.controlplane.service;

import com.platform.controlplane.domain.TaskExecution;
import com.platform.controlplane.domain.Worker;
import com.platform.controlplane.repository.TaskExecutionRepository;
import com.platform.controlplane.repository.WorkerRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicReference;

@Service
public class DashboardProjectionService {

    private static final Logger log = LoggerFactory.getLogger(DashboardProjectionService.class);

    private final TaskExecutionRepository taskExecutionRepository;
    private final WorkerRepository workerRepository;

    private final AtomicReference<Map<String, Object>> cachedSummary = new AtomicReference<>();

    public DashboardProjectionService(TaskExecutionRepository taskExecutionRepository, WorkerRepository workerRepository) {
        this.taskExecutionRepository = taskExecutionRepository;
        this.workerRepository = workerRepository;
        // Initialize with empty summary
        cachedSummary.set(Map.of(
            "totalTasksCount", 0L,
            "succeededTasksCount", 0L,
            "failedTasksCount", 0L,
            "runningTasksCount", 0L,
            "successRatePercent", 0.0,
            "totalWorkersCount", 0L,
            "onlineWorkersCount", 0L
        ));
    }

    /**
     * Cache Design:
     * - key: dashboard-summary
     * - TTL: 10 seconds (scheduled refresh)
     * - source of truth: PostgreSQL (TaskExecution, Worker)
     * - invalidation trigger: Fixed rate 10s schedule
     * - stale behaviour: Serve last known good value
     * - outage behaviour: Return stale data and log warning
     * - metrics: Time to compute projection
     * - maximum size: 1 entry (AtomicReference)
     */
    @Scheduled(fixedRateString = "${platform.dashboard.projection.interval:10000}")
    public void refreshDashboardProjection() {
        try {
            long totalTasks = taskExecutionRepository.count();
            long successTasks = taskExecutionRepository.countByStatus(TaskExecution.TaskStatus.SUCCEEDED);
            long failedTasks = taskExecutionRepository.countByStatus(TaskExecution.TaskStatus.FAILED);
            long runningTasks = taskExecutionRepository.countByStatus(TaskExecution.TaskStatus.RUNNING);

            double successRate = totalTasks == 0 ? 0.0 : ((double) successTasks / totalTasks) * 100.0;

            long workersCount = workerRepository.count();
            long onlineWorkers = workerRepository.countByStatus(Worker.WorkerStatus.IDLE) + workerRepository.countByStatus(Worker.WorkerStatus.ACTIVE) + workerRepository.countByStatus(Worker.WorkerStatus.FULL);

            Map<String, Object> summary = Map.of(
                "totalTasksCount", totalTasks,
                "succeededTasksCount", successTasks,
                "failedTasksCount", failedTasks,
                "runningTasksCount", runningTasks,
                "successRatePercent", Math.round(successRate * 100.0) / 100.0,
                "totalWorkersCount", workersCount,
                "onlineWorkersCount", onlineWorkers
            );

            cachedSummary.set(summary);
            log.debug("Dashboard projection refreshed.");
        } catch (Exception e) {
            log.warn("Failed to refresh dashboard projection. Serving stale data.", e);
        }
    }

    public Map<String, Object> getDashboardSummary() {
        return cachedSummary.get();
    }
}
