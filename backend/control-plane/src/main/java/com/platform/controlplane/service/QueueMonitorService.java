package com.platform.controlplane.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.time.OffsetDateTime;
import com.fasterxml.jackson.databind.ObjectMapper;

@Service
public class QueueMonitorService {

    private static final Logger log = LoggerFactory.getLogger(QueueMonitorService.class);
    private final RabbitMQMetricsService metricsService;
    private final RedisTemplate<String, Object> redisTemplate;
    private final ObjectMapper objectMapper = com.fasterxml.jackson.databind.json.JsonMapper.builder().findAndAddModules().build();

    public QueueMonitorService(RabbitMQMetricsService metricsService, RedisTemplate<String, Object> redisTemplate) {
        this.metricsService = metricsService;
        this.redisTemplate = redisTemplate;
    }

    @Scheduled(fixedRate = 10000)
    public void monitorQueues() {
        try {
            List<Map<String, Object>> metrics = metricsService.getQueueMetrics();
            for (Map<String, Object> queueMetric : metrics) {
                emitQueueEvent(queueMetric);
            }
        } catch (Exception e) {
            log.debug("Failed to monitor queues: {}", e.getMessage());
        }
    }

    private void emitQueueEvent(Map<String, Object> queueMetric) {
        try {
            String eventPayload = objectMapper.writeValueAsString(Map.of(
                "eventId", UUID.randomUUID().toString(),
                "eventType", "QUEUE_METRICS_UPDATED",
                "sourceApplication", "CONTROL_PLANE",
                "timestamp", OffsetDateTime.now().toString(),
                "metadata", queueMetric
            ));
            redisTemplate.convertAndSend("orchestration:global:events:track", eventPayload);
        } catch (Exception e) {
            log.error("Failed to emit queue event", e);
        }
    }
}
