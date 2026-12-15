package com.platform.controlplane.scheduling;

import com.platform.controlplane.domain.TaskSchedule;
import org.quartz.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.util.TimeZone;

@Service
public class QuartzSchedulerService {
    private static final Logger log = LoggerFactory.getLogger(QuartzSchedulerService.class);

    private final Scheduler scheduler;

    public QuartzSchedulerService(Scheduler scheduler) {
        this.scheduler = scheduler;
    }

    public void schedule(TaskSchedule taskSchedule) {
        try {
            TriggerKey triggerKey = getTriggerKey(taskSchedule);
            JobKey jobKey = getJobKey(taskSchedule);

            if (scheduler.checkExists(triggerKey)) {
                log.info("Schedule {} already exists in Quartz. Updating trigger.", taskSchedule.getId());
                update(taskSchedule);
                return;
            }

            JobDetail jobDetail = JobBuilder.newJob(PlatformTriggerJob.class)
                    .withIdentity(jobKey)
                    .usingJobData("targetType", taskSchedule.getTargetType().name())
                    .usingJobData("targetId", taskSchedule.getTargetDefinitionId().toString())
                    .usingJobData("namespaceId", taskSchedule.getNamespace().getId().toString())
                    .usingJobData("inputPayload", taskSchedule.getInputPayload())
                    .storeDurably()
                    .build();

            CronTrigger trigger = TriggerBuilder.newTrigger()
                    .withIdentity(triggerKey)
                    .forJob(jobDetail)
                    .withSchedule(CronScheduleBuilder.cronSchedule(taskSchedule.getCronExpression())
                            .inTimeZone(TimeZone.getTimeZone(taskSchedule.getTimeZone()))
                            .withMisfireHandlingInstructionDoNothing()) // sensible misfire instruction
                    .build();

            scheduler.scheduleJob(jobDetail, trigger);
            
            if (!taskSchedule.isEnabled()) {
                scheduler.pauseTrigger(triggerKey);
            }

            log.info("Successfully scheduled trigger in Quartz for schedule: {}", taskSchedule.getId());

        } catch (Exception e) {
            log.error("Failed to schedule job in Quartz for schedule ID {}: {}", taskSchedule.getId(), e.getMessage(), e);
            throw new RuntimeException("Quartz scheduling failed", e);
        }
    }

    public void pause(TaskSchedule taskSchedule) {
        try {
            TriggerKey triggerKey = getTriggerKey(taskSchedule);
            if (scheduler.checkExists(triggerKey)) {
                scheduler.pauseTrigger(triggerKey);
                log.info("Paused Quartz trigger for schedule: {}", taskSchedule.getId());
            }
        } catch (Exception e) {
            log.error("Failed to pause Quartz trigger for schedule {}: {}", taskSchedule.getId(), e.getMessage());
        }
    }

    public void resume(TaskSchedule taskSchedule) {
        try {
            TriggerKey triggerKey = getTriggerKey(taskSchedule);
            if (scheduler.checkExists(triggerKey)) {
                scheduler.resumeTrigger(triggerKey);
                log.info("Resumed Quartz trigger for schedule: {}", taskSchedule.getId());
            } else {
                // If it does not exist, recreate/schedule it
                schedule(taskSchedule);
            }
        } catch (Exception e) {
            log.error("Failed to resume Quartz trigger for schedule {}: {}", taskSchedule.getId(), e.getMessage());
        }
    }

    public void update(TaskSchedule taskSchedule) {
        try {
            TriggerKey triggerKey = getTriggerKey(taskSchedule);
            if (!scheduler.checkExists(triggerKey)) {
                schedule(taskSchedule);
                return;
            }

            CronTrigger newTrigger = TriggerBuilder.newTrigger()
                    .withIdentity(triggerKey)
                    .withSchedule(CronScheduleBuilder.cronSchedule(taskSchedule.getCronExpression())
                            .inTimeZone(TimeZone.getTimeZone(taskSchedule.getTimeZone()))
                            .withMisfireHandlingInstructionDoNothing())
                    .build();

            scheduler.rescheduleJob(triggerKey, newTrigger);
            
            if (!taskSchedule.isEnabled()) {
                scheduler.pauseTrigger(triggerKey);
            } else {
                scheduler.resumeTrigger(triggerKey);
            }

            log.info("Successfully rescheduled Quartz trigger for schedule: {}", taskSchedule.getId());

        } catch (Exception e) {
            log.error("Failed to reschedule Quartz trigger for schedule {}: {}", taskSchedule.getId(), e.getMessage(), e);
            throw new RuntimeException("Quartz rescheduling failed", e);
        }
    }

    public void delete(TaskSchedule taskSchedule) {
        try {
            JobKey jobKey = getJobKey(taskSchedule);
            if (scheduler.checkExists(jobKey)) {
                scheduler.deleteJob(jobKey);
                log.info("Deleted Quartz job and triggers for schedule: {}", taskSchedule.getId());
            }
        } catch (Exception e) {
            log.error("Failed to delete Quartz job for schedule {}: {}", taskSchedule.getId(), e.getMessage());
        }
    }

    private TriggerKey getTriggerKey(TaskSchedule schedule) {
        return TriggerKey.triggerKey("trigger-" + schedule.getId().toString(), "platform-triggers");
    }

    private JobKey getJobKey(TaskSchedule schedule) {
        return JobKey.jobKey("job-" + schedule.getId().toString(), "platform-jobs");
    }
}
