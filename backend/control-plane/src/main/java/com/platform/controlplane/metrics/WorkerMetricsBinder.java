package com.platform.controlplane.metrics;

import com.platform.controlplane.domain.Worker;
import com.platform.controlplane.repository.WorkerRepository;
import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.binder.MeterBinder;
import org.springframework.stereotype.Component;

@Component
public class WorkerMetricsBinder implements MeterBinder {

    private final WorkerRepository workerRepository;

    public WorkerMetricsBinder(WorkerRepository workerRepository) {
        this.workerRepository = workerRepository;
    }

    @Override
    public void bindTo(MeterRegistry registry) {
        Gauge.builder("platform.worker.processes", workerRepository, 
                repo -> repo.countByStatus(Worker.WorkerStatus.IDLE) + repo.countByStatus(Worker.WorkerStatus.ACTIVE) + repo.countByStatus(Worker.WorkerStatus.FULL))
            .description("Number of online worker processes")
            .register(registry);

        Gauge.builder("platform.worker.slots.total", workerRepository, 
                repo -> {
                    return repo.findAll().stream()
                        .filter(w -> w.getStatus() == Worker.WorkerStatus.IDLE || w.getStatus() == Worker.WorkerStatus.ACTIVE || w.getStatus() == Worker.WorkerStatus.FULL)
                        .mapToInt(Worker::getMaxConcurrency)
                        .sum();
                })
            .description("Total number of available slots across online workers")
            .register(registry);

        Gauge.builder("platform.worker.slots.used", workerRepository, 
                repo -> {
                    return repo.findAll().stream()
                        .filter(w -> w.getStatus() == Worker.WorkerStatus.IDLE || w.getStatus() == Worker.WorkerStatus.ACTIVE || w.getStatus() == Worker.WorkerStatus.FULL)
                        .mapToInt(Worker::getActiveExecutionCount)
                        .sum();
                })
            .description("Total number of occupied slots across online workers")
            .register(registry);
            
        Gauge.builder("platform.worker.slots.available", workerRepository, 
                repo -> {
                    return repo.findAll().stream()
                        .filter(w -> w.getStatus() == Worker.WorkerStatus.IDLE || w.getStatus() == Worker.WorkerStatus.ACTIVE || w.getStatus() == Worker.WorkerStatus.FULL)
                        .mapToInt(w -> Math.max(0, w.getMaxConcurrency() - w.getActiveExecutionCount()))
                        .sum();
                })
            .description("Total number of available free slots")
            .register(registry);
    }
}
