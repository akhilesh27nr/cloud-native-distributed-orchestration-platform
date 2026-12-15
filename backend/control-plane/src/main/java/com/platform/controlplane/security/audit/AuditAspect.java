package com.platform.controlplane.security.audit;

import com.platform.controlplane.security.TenantContext;
import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.aspectj.lang.reflect.MethodSignature;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.UUID;

@Aspect
@Component
public class AuditAspect {

    private final SecurityAuditEventRepository auditEventRepository;
    private final com.platform.controlplane.repository.OutboxMessageRepository outboxMessageRepository;
    private final com.fasterxml.jackson.databind.ObjectMapper objectMapper;

    public AuditAspect(SecurityAuditEventRepository auditEventRepository, 
                       com.platform.controlplane.repository.OutboxMessageRepository outboxMessageRepository,
                       com.fasterxml.jackson.databind.ObjectMapper objectMapper) {
        this.auditEventRepository = auditEventRepository;
        this.outboxMessageRepository = outboxMessageRepository;
        this.objectMapper = objectMapper;
    }

    @Around("@annotation(auditLog)")
    public Object logAudit(ProceedingJoinPoint joinPoint, AuditLog auditLog) throws Throwable {
        AuditEvent event = new AuditEvent();
        event.setId(UUID.randomUUID().toString());
        event.setAction(auditLog.action());
        event.setResourceType(auditLog.resourceType());
        event.setCreatedAt(Instant.now());
        event.setTenantId(TenantContext.getTenantId() != null ? TenantContext.getTenantId().toString() : null);
        event.setNamespaceId(null);

        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null) {
            event.setActorId(auth.getName());
            event.setActorName(auth.getName());
        } else {
            event.setActorId("system");
            event.setActorName("System");
        }

        // Try to extract resourceId
        if (!auditLog.resourceIdParam().isEmpty()) {
            MethodSignature signature = (MethodSignature) joinPoint.getSignature();
            String[] parameterNames = signature.getParameterNames();
            Object[] args = joinPoint.getArgs();
            for (int i = 0; i < parameterNames.length; i++) {
                if (parameterNames[i].equals(auditLog.resourceIdParam()) && args[i] != null) {
                    event.setResourceId(args[i].toString());
                    break;
                }
            }
        }

        try {
            Object result = joinPoint.proceed();
            event.setResult("SUCCESS");
            return result;
        } catch (Throwable t) {
            event.setResult("FAILURE");
            event.setDetails(t.getMessage());
            throw t;
        } finally {
            auditEventRepository.save(event);
            try {
                com.platform.controlplane.domain.OutboxMessage outbox = new com.platform.controlplane.domain.OutboxMessage();
                outbox.setId(UUID.randomUUID());
                outbox.setEventType("AUDIT_EVENT_CREATED");
                
                com.fasterxml.jackson.databind.node.ObjectNode payload = objectMapper.createObjectNode();
                payload.put("eventId", event.getId());
                payload.put("action", event.getAction());
                payload.put("resourceType", event.getResourceType());
                payload.put("actorId", event.getActorId());
                payload.put("tenantId", event.getTenantId());
                outbox.setPayload(objectMapper.writeValueAsString(payload));
                
                outbox.setCreatedAt(java.time.OffsetDateTime.now());
                outbox.setStatus(com.platform.controlplane.domain.OutboxMessage.OutboxStatus.PENDING);
                outbox.setAttemptCount(0);
                outboxMessageRepository.save(outbox);
            } catch (Exception ignored) { org.slf4j.LoggerFactory.getLogger(this.getClass()).error("Exception ignored", ignored); }
        }
    }
}
