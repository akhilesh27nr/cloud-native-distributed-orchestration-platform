package com.platform.controlplane.scheduling;

import com.platform.controlplane.domain.TaskSchedule;
import com.platform.controlplane.repository.TaskScheduleRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class ScheduleInitializationService implements CommandLineRunner {
    private static final Logger log = LoggerFactory.getLogger(ScheduleInitializationService.class);

    private final TaskScheduleRepository scheduleRepository;
    private final QuartzSchedulerService quartzSchedulerService;

    public ScheduleInitializationService(TaskScheduleRepository scheduleRepository,
                                         QuartzSchedulerService quartzSchedulerService) {
        this.scheduleRepository = scheduleRepository;
        this.quartzSchedulerService = quartzSchedulerService;
    }

    @Override
    public void run(String... args) {
        log.info("Initializing active task/workflow schedules in Quartz...");
        try {
            List<TaskSchedule> activeSchedules = scheduleRepository.findByEnabledTrue();
            log.info("Found {} active schedules to load into Quartz.", activeSchedules.size());
            for (TaskSchedule schedule : activeSchedules) {
                quartzSchedulerService.schedule(schedule);
            }
            log.info("Quartz schedule initialization completed successfully.");
        } catch (Exception e) {
            log.error("Failed to initialize Quartz schedules at startup: {}", e.getMessage(), e);
        }
    }
}
