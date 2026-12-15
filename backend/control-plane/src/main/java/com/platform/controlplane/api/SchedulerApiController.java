package com.platform.controlplane.api;

import com.platform.controlplane.domain.TaskSchedule;
import com.platform.controlplane.repository.TaskScheduleRepository;
import com.platform.controlplane.security.TenantContext;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.OffsetDateTime;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/schedules")
@PreAuthorize("hasAnyRole('OPERATOR', 'PLATFORM_ADMIN')")
public class SchedulerApiController {

    @Autowired
    private TaskScheduleRepository scheduleRepository;

    @Autowired(required = false)
    private com.platform.controlplane.scheduling.QuartzSchedulerService quartzScheduler;

    @GetMapping
    public ResponseEntity<?> getSchedules(@RequestParam(required = false) UUID namespaceId,
                                          @RequestParam(required = false) Integer page, 
                                          @RequestParam(required = false) Integer size) {
        if (page == null && size == null) {
            if (namespaceId != null) {
                return ResponseEntity.ok(scheduleRepository.findByNamespaceId(namespaceId));
            }
            return ResponseEntity.ok(scheduleRepository.findAll());
        }
        int p = page != null ? page : 0;
        int s = size != null ? size : 20;
        Page<TaskSchedule> schedules = scheduleRepository.findAll(PageRequest.of(p, s, Sort.by("createdAt").descending()));
        
        return ResponseEntity.ok(Map.of(
            "items", schedules.getContent(),
            "totalItems", schedules.getTotalElements(),
            "totalPages", schedules.getTotalPages()
        ));
    }

    @PostMapping
    public ResponseEntity<?> createSchedule(@RequestBody TaskSchedule request) {
        if (request.getId() == null) {
            request.setId(UUID.randomUUID());
        }
        if (request.getCreatedAt() == null) {
            request.setCreatedAt(OffsetDateTime.now());
        }
        request.setUpdatedAt(OffsetDateTime.now());
        request.setTenantId(TenantContext.getTenantId());
        
        TaskSchedule saved = scheduleRepository.save(request);
        if (quartzScheduler != null && saved.getNamespace() != null) {
            try {
                quartzScheduler.schedule(saved);
            } catch (Exception ignored) {}
        }
        return ResponseEntity.ok(saved);
    }

    @PutMapping("/{id}/toggle")
    public ResponseEntity<?> toggleSchedule(@PathVariable UUID id, @RequestParam boolean enabled) {
        return scheduleRepository.findById(id).map(schedule -> {
            schedule.setEnabled(enabled);
            schedule.setUpdatedAt(OffsetDateTime.now());
            TaskSchedule updated = scheduleRepository.save(schedule);
            if (quartzScheduler != null) {
                try {
                    if (enabled) {
                        quartzScheduler.resume(schedule);
                    } else {
                        quartzScheduler.pause(schedule);
                    }
                } catch (Exception ignored) {}
            }
            return ResponseEntity.ok(updated);
        }).orElse(ResponseEntity.notFound().build());
    }

    @PatchMapping("/{id}/enabled")
    public ResponseEntity<?> patchScheduleEnabled(@PathVariable UUID id, @RequestParam boolean enabled) {
        return toggleSchedule(id, enabled);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteSchedule(@PathVariable UUID id) {
        scheduleRepository.findById(id).ifPresent(schedule -> {
            if (quartzScheduler != null) {
                try {
                    quartzScheduler.delete(schedule);
                } catch (Exception ignored) {}
            }
            scheduleRepository.delete(schedule);
        });
        return ResponseEntity.ok().build();
    }
}
