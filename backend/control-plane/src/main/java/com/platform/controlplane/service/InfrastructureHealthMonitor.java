package com.platform.controlplane.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.time.OffsetDateTime;
import java.util.Map;
import java.util.UUID;

@Service
public class InfrastructureHealthMonitor {

    private static final Logger log = LoggerFactory.getLogger(InfrastructureHealthMonitor.class);
    private final RedisTemplate<String, Object> redisTemplate;
    private final ObjectMapper objectMapper = com.fasterxml.jackson.databind.json.JsonMapper.builder().findAndAddModules().build();

    public InfrastructureHealthMonitor(RedisTemplate<String, Object> redisTemplate) {
        this.redisTemplate = redisTemplate;
    }

    @Scheduled(fixedRate = 15000)
    public void monitorHealth() {
        try {
            Runtime runtime = Runtime.getRuntime();
            long maxMemory = runtime.maxMemory();
            long allocatedMemory = runtime.totalMemory();
            long freeMemory = runtime.freeMemory();
            long usedMemory = allocatedMemory - freeMemory;
            
            double memoryUsagePct = (double) usedMemory / maxMemory * 100.0;
            String status = memoryUsagePct > 90 ? "CRITICAL" : (memoryUsagePct > 75 ? "WARNING" : "HEALTHY");

            Map<String, Object> healthData = Map.of(
                "service", "control-plane",
                "status", status,
                "memoryUsagePercent", String.format("%.2f", memoryUsagePct),
                "usedMemoryMb", usedMemory / (1024 * 1024),
                "maxMemoryMb", maxMemory / (1024 * 1024)
            );

            String eventPayload = objectMapper.writeValueAsString(Map.of(
                "eventId", UUID.randomUUID().toString(),
                "eventType", "INFRASTRUCTURE_HEALTH_UPDATED",
                "sourceApplication", "CONTROL_PLANE",
                "timestamp", OffsetDateTime.now().toString(),
                "metadata", healthData
            ));
            
            redisTemplate.convertAndSend("orchestration:global:events:track", eventPayload);
        } catch (Exception e) {
            log.error("Failed to emit infrastructure health event", e);
        }
    }
}
