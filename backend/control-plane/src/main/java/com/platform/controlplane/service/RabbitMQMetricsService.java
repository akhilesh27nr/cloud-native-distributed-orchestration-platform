package com.platform.controlplane.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.web.client.RestTemplateBuilder;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
public class RabbitMQMetricsService {

    private static final Logger log = LoggerFactory.getLogger(RabbitMQMetricsService.class);
    private final RestTemplate restTemplate;

    @Value("${spring.rabbitmq.host:localhost}")
    private String host;

    @Value("${spring.rabbitmq.port:5672}")
    private String port;

    public RabbitMQMetricsService(
            RestTemplateBuilder restTemplateBuilder,
            @Value("${spring.rabbitmq.username:guest}") String username,
            @Value("${spring.rabbitmq.password:guest}") String password) {
        this.restTemplate = restTemplateBuilder
                .basicAuthentication(username, password)
                .setConnectTimeout(Duration.ofSeconds(2))
                .setReadTimeout(Duration.ofSeconds(2))
                .build();
    }

    @SuppressWarnings("unchecked")
    public List<Map<String, Object>> getQueueMetrics() {
        String managementUrl = "http://" + host + ":15672/api/queues";

        try {
            List<Map<String, Object>> rawQueues = restTemplate.getForObject(managementUrl, List.class);
            List<Map<String, Object>> result = new ArrayList<>();

            if (rawQueues != null) {
                for (Map<String, Object> q : rawQueues) {
                    long ready = q.get("messages_ready") instanceof Number n ? n.longValue() : 0L;
                    long unacked = q.get("messages_unacknowledged") instanceof Number n ? n.longValue() : 0L;
                    long totalMessages = q.get("messages") instanceof Number n ? n.longValue() : (ready + unacked);

                    Map<String, Object> metrics = new HashMap<>();
                    metrics.put("queueName", q.get("name"));
                    metrics.put("name", q.get("name"));
                    metrics.put("readyMessageCount", ready);
                    metrics.put("unacknowledgedCount", unacked);
                    metrics.put("messages_ready", ready);
                    metrics.put("messages_unacknowledged", unacked);
                    metrics.put("messages", totalMessages);
                    metrics.put("consumerCount", q.get("consumers"));

                    Map<String, Object> messageStats = (Map<String, Object>) q.get("message_stats");
                    if (messageStats != null) {
                        metrics.put("publishRate", extractRate(messageStats, "publish_details"));
                        metrics.put("deliveryRate", extractRate(messageStats, "deliver_get_details"));
                        metrics.put("acknowledgementRate", extractRate(messageStats, "ack_details"));
                        metrics.put("redeliveryCount", messageStats.getOrDefault("redeliver", 0));
                    } else {
                        metrics.put("publishRate", 0.0);
                        metrics.put("deliveryRate", 0.0);
                        metrics.put("acknowledgementRate", 0.0);
                        metrics.put("redeliveryCount", 0);
                    }

                    metrics.put("queueStatus", q.get("state"));
                    metrics.put("collectedTimestamp", OffsetDateTime.now().toString());

                    result.add(metrics);
                }
            }
            return result;
        } catch (Exception e) {
            log.warn("RabbitMQ Management API unavailable at {}: {}", managementUrl, e.getMessage());
            return Collections.emptyList();
        }
    }
    
    private Double extractRate(Map<String, Object> messageStats, String detailsKey) {
        Map<String, Object> details = (Map<String, Object>) messageStats.get(detailsKey);
        if (details != null && details.get("rate") != null) {
            Object rate = details.get("rate");
            if (rate instanceof Number) {
                return ((Number) rate).doubleValue();
            }
        }
        return 0.0;
    }
}
