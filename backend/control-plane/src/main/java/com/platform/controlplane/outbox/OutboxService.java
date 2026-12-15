package com.platform.controlplane.outbox;

import com.platform.eventcontracts.EventEnvelope;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.platform.controlplane.domain.OutboxMessage;
import com.platform.controlplane.repository.OutboxMessageRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
public class OutboxService {
    private static final Logger log = LoggerFactory.getLogger(OutboxService.class);

    private final OutboxMessageRepository outboxMessageRepository;
    private final ObjectMapper objectMapper;

    public OutboxService(OutboxMessageRepository outboxMessageRepository, ObjectMapper objectMapper) {
        this.outboxMessageRepository = outboxMessageRepository;
        this.objectMapper = objectMapper;
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void writeEvent(String aggregateType, UUID aggregateId, String eventType, Object payload) {
        try {
            String correlationId = org.slf4j.MDC.get("correlationId");
            if (correlationId == null) {
                correlationId = UUID.randomUUID().toString(); // Enforce correlation ID if missing
            }
            
            EventEnvelope<Object> envelope = new EventEnvelope<>();
            envelope.setEventId(UUID.randomUUID().toString());
            envelope.setEventType(eventType);
            envelope.setAggregateType(aggregateType);
            envelope.setAggregateId(aggregateId != null ? aggregateId.toString() : null);
            envelope.setCorrelationId(correlationId);
            envelope.setSourceService("control-plane");
            envelope.setOccurredAt(java.time.OffsetDateTime.now());
            envelope.setPayload(payload);

            String jsonPayload = objectMapper.writeValueAsString(envelope);
            OutboxMessage message = new OutboxMessage(aggregateType, aggregateId, eventType, jsonPayload);
            
            java.util.Map<String, String> headers = new java.util.HashMap<>();
            headers.put("X-Correlation-ID", correlationId);
            message.setHeaders(objectMapper.writeValueAsString(headers));
            
            outboxMessageRepository.save(message);
            log.info("Saved outbox event: {} for {} {}", eventType, aggregateType, aggregateId);
        } catch (Exception e) {
            log.error("Failed to write outbox event: {}", e.getMessage(), e);
            throw new RuntimeException("Could not serialize event payload for outbox", e);
        }
    }
}
