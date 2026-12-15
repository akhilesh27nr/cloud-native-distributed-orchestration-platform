package com.platform.controlplane.api;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestTemplate;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.web.client.RestTemplateBuilder;

import java.util.*;
import com.platform.controlplane.security.audit.AuditLog;

@RestController
@RequestMapping("/api/v1/dlq")
@PreAuthorize("hasAnyRole('OPERATOR', 'PLATFORM_ADMIN')")
public class DlqApiController {
    private static final Logger log = LoggerFactory.getLogger(DlqApiController.class);
    
    private final RabbitTemplate rabbitTemplate;
    private final RestTemplate restTemplate;
    private final String host;

    public DlqApiController(RabbitTemplate rabbitTemplate,
                            RestTemplateBuilder restTemplateBuilder,
                            @Value("${spring.rabbitmq.host:localhost}") String host,
                            @Value("${spring.rabbitmq.username:guest}") String username,
                            @Value("${spring.rabbitmq.password:guest}") String password) {
        this.rabbitTemplate = rabbitTemplate;
        this.host = host;
        this.restTemplate = restTemplateBuilder
                .basicAuthentication(username, password)
                .build();
    }

    @GetMapping("/messages")
    public ResponseEntity<List<Map<String, Object>>> getDlqMessages(@RequestParam(defaultValue = "10") int count) {
        String managementUrl = "http://" + host + ":15672/api/queues/%2F/queue.dlq/get";
        try {
            Map<String, Object> requestBody = new HashMap<>();
            requestBody.put("count", count);
            requestBody.put("ackmode", "ack_requeue_true"); // peek only
            requestBody.put("encoding", "auto");
            
            List<Map<String, Object>> messages = restTemplate.postForObject(managementUrl, requestBody, List.class);
            return ResponseEntity.ok(messages != null ? messages : Collections.emptyList());
        } catch (Exception e) {
            log.error("Failed to peek DLQ messages: {}", e.getMessage());
            return ResponseEntity.status(500).build();
        }
    }

    @PostMapping("/messages/replay")
    @AuditLog(action = "DLQ_RETRY", resourceType = "DLQ_MESSAGE")
    public ResponseEntity<Map<String, String>> replayMessages(@RequestParam(defaultValue = "10") int count) {
        int replayed = 0;
        for (int i = 0; i < count; i++) {
            Message msg = rabbitTemplate.receive("queue.dlq", 1000);
            if (msg == null) break;
            
            // Re-publish to the original exchange (found in x-death headers)
            try {
                List<Map<String, Object>> xDeath = (List<Map<String, Object>>) msg.getMessageProperties().getHeaders().get("x-death");
                String exchange = null;
                String routingKey = null;
                if (xDeath != null && !xDeath.isEmpty()) {
                    exchange = (String) xDeath.get(0).get("exchange");
                    List<String> routingKeys = (List<String>) xDeath.get(0).get("routing-keys");
                    if (routingKeys != null && !routingKeys.isEmpty()) {
                        routingKey = routingKeys.get(0);
                    }
                }
                
                if (exchange == null) exchange = "exchange.task.dispatch"; // fallback
                if (routingKey == null) routingKey = "task.dlq.replay";
                
                // Clear DLQ headers before replay
                msg.getMessageProperties().getHeaders().remove("x-death");
                msg.getMessageProperties().getHeaders().remove("x-first-death-exchange");
                msg.getMessageProperties().getHeaders().remove("x-first-death-queue");
                msg.getMessageProperties().getHeaders().remove("x-first-death-reason");
                
                rabbitTemplate.send(exchange, routingKey, msg);
                replayed++;
            } catch (Exception e) {
                log.error("Failed to replay message", e);
                // requeue if failed? In basic get we already popped it. If it fails, we should maybe drop or DLQ it again.
                // For now, we continue.
            }
        }
        
        return ResponseEntity.ok(Map.of("message", "Replayed " + replayed + " messages from DLQ."));
    }
    
    @DeleteMapping("/messages/discard")
    @AuditLog(action = "DLQ_DISCARD", resourceType = "DLQ_MESSAGE")
    public ResponseEntity<Map<String, String>> discardMessages(@RequestParam(defaultValue = "10") int count) {
        int discarded = 0;
        for (int i = 0; i < count; i++) {
            Message msg = rabbitTemplate.receive("queue.dlq", 1000);
            if (msg == null) break;
            discarded++;
        }
        return ResponseEntity.ok(Map.of("message", "Discarded " + discarded + " messages from DLQ."));
    }
}
