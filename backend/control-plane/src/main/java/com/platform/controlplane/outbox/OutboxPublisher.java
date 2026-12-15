package com.platform.controlplane.outbox;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.platform.controlplane.domain.OutboxMessage;
import com.platform.controlplane.domain.OutboxMessage.OutboxStatus;
import com.platform.controlplane.queues.config.RabbitMQConfig;
import com.platform.controlplane.repository.OutboxMessageRepository;
import com.platform.eventcontracts.TaskDispatchMessage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.connection.CorrelationData;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.data.domain.PageRequest;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;

@Service
public class OutboxPublisher {
    private static final Logger log = LoggerFactory.getLogger(OutboxPublisher.class);

    private final OutboxMessageRepository outboxMessageRepository;
    private final RabbitTemplate rabbitTemplate;
    private final ObjectMapper objectMapper;
    private final TransactionTemplate transactionTemplate;

    @org.springframework.beans.factory.annotation.Value("${platform.queue.shards:32}")
    private int shardCount;

    @org.springframework.beans.factory.annotation.Value("${platform.cell.region:local}")
    private String cellRegion;
    
    private final String instanceId = UUID.randomUUID().toString();

    public OutboxPublisher(OutboxMessageRepository outboxMessageRepository,
                           RabbitTemplate rabbitTemplate,
                           ObjectMapper objectMapper,
                           TransactionTemplate transactionTemplate) {
        this.outboxMessageRepository = outboxMessageRepository;
        this.rabbitTemplate = rabbitTemplate;
        this.objectMapper = objectMapper;
        this.transactionTemplate = transactionTemplate;
    }

    @Scheduled(fixedDelayString = "${platform.outbox.scan-interval-ms:1000}")
    public void publishPendingMessages() {
        OffsetDateTime now = OffsetDateTime.now();
        List<OutboxMessage> pending = transactionTemplate.execute(status -> {
            List<OutboxMessage> messages = outboxMessageRepository.findAndLockNextPendingMessages(now, 50);
            for (OutboxMessage msg : messages) {
                msg.setStatus(OutboxStatus.PROCESSING);
                msg.setOwner(instanceId);
                msg.setLockExpiry(OffsetDateTime.now().plusSeconds(30));
            }
            return outboxMessageRepository.saveAll(messages);
        });

        if (pending == null || pending.isEmpty()) {
            return;
        }

        log.debug("Found {} pending outbox messages to publish", pending.size());

        List<CompletableFuture<Void>> futures = new ArrayList<>();

        for (OutboxMessage message : pending) {
            try {
                String correlationId = null;
                if (message.getHeaders() != null) {
                    try {
                        java.util.Map<String, String> hdrs = objectMapper.readValue(message.getHeaders(), new com.fasterxml.jackson.core.type.TypeReference<java.util.Map<String, String>>(){});
                        correlationId = hdrs.get("X-Correlation-ID");
                    } catch (Exception ignored) { org.slf4j.LoggerFactory.getLogger(this.getClass()).error("Exception ignored", ignored); }
                }
                final String finalCorrId = correlationId;
                
                CorrelationData correlationData = new CorrelationData(message.getId().toString());

                com.fasterxml.jackson.databind.JsonNode envelopeNode = objectMapper.readTree(message.getPayload());
                
                int partition = Math.abs((correlationId != null ? correlationId : (message.getAggregateId() != null ? message.getAggregateId().toString() : message.getId().toString())).hashCode()) % 4;
                
                if ("TASK_DISPATCH".equals(message.getEventType())) {
                    com.fasterxml.jackson.databind.JsonNode payloadNode = envelopeNode.get("payload");
                    String taskType = payloadNode != null && payloadNode.has("taskKey") ? payloadNode.get("taskKey").asText() : "unknown";
                    String routingKey = "task." + taskType + "." + partition;
                    
                    rabbitTemplate.convertAndSend("exchange.task.dispatch", routingKey, envelopeNode, m -> {
                        if (finalCorrId != null) m.getMessageProperties().setHeader("X-Correlation-ID", finalCorrId);
                        return m;
                    }, correlationData);
                } else if (message.getEventType() != null && (message.getEventType().startsWith("WORKFLOW_") || message.getEventType().startsWith("TASK_"))) {
                    String routingKey = "event.workflow." + message.getEventType().toLowerCase() + "." + partition;
                    rabbitTemplate.convertAndSend("exchange.event.workflow", routingKey, envelopeNode, m -> {
                        if (finalCorrId != null) m.getMessageProperties().setHeader("X-Correlation-ID", finalCorrId);
                        return m;
                    }, correlationData);
                } else if (message.getEventType() != null && (message.getEventType().startsWith("AUDIT_") || message.getEventType().startsWith("SECURITY_"))) {
                    rabbitTemplate.convertAndSend("exchange.event.security", "event.security." + message.getEventType().toLowerCase(), envelopeNode, m -> {
                        if (finalCorrId != null) m.getMessageProperties().setHeader("X-Correlation-ID", finalCorrId);
                        return m;
                    }, correlationData);
                } else {
                    // Default to commerce events
                    rabbitTemplate.convertAndSend("exchange.event.commerce", "event.commerce." + (message.getEventType() != null ? message.getEventType().toLowerCase() : "unknown"), envelopeNode, m -> {
                        if (finalCorrId != null) m.getMessageProperties().setHeader("X-Correlation-ID", finalCorrId);
                        return m;
                    }, correlationData);
                }

                futures.add(correlationData.getFuture().handle((confirm, ex) -> {
                    transactionTemplate.executeWithoutResult(status -> {
                        OutboxMessage msg = outboxMessageRepository.findById(message.getId()).orElse(null);
                        if (msg == null) return;
                        
                        if (ex != null || (confirm != null && !confirm.isAck())) {
                            String err = ex != null ? ex.getMessage() : (confirm != null ? confirm.getReason() : "Unknown");
                            handlePublishFailure(msg, err);
                        } else {
                            msg.setStatus(OutboxStatus.PUBLISHED);
                            msg.setPublished(true);
                            msg.setPublishedAt(OffsetDateTime.now());
                            msg.setAttemptCount(msg.getAttemptCount() + 1);
                            outboxMessageRepository.save(msg);
                        }
                    });
                    return null;
                }));

            } catch (Exception e) {
                transactionTemplate.executeWithoutResult(status -> {
                    OutboxMessage msg = outboxMessageRepository.findById(message.getId()).orElse(null);
                    if (msg != null) handlePublishFailure(msg, e.getMessage());
                });
            }
        }
        
        try {
            CompletableFuture.allOf(futures.toArray(new CompletableFuture[0])).join();
        } catch (Exception e) {
            log.error("Error waiting for publisher confirms: {}", e.getMessage());
        }
    }

    private void handlePublishFailure(OutboxMessage msg, String error) {
        log.error("Failed to publish outbox message {}: {}", msg.getId(), error);
        msg.setAttemptCount(msg.getAttemptCount() + 1);
        msg.setLastError(error);
        if (msg.getAttemptCount() >= 10) {
            msg.setStatus(OutboxStatus.FAILED);
        } else {
            msg.setStatus(OutboxStatus.RETRY_SCHEDULED);
            long delay = (long) Math.pow(2, msg.getAttemptCount()); // exponential backoff
            msg.setNextAttemptAt(OffsetDateTime.now().plusSeconds(Math.min(delay, 3600))); // max 1hr
        }
        outboxMessageRepository.save(msg);
    }
}
