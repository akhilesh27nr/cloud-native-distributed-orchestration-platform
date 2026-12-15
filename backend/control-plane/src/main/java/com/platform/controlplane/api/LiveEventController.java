package com.platform.controlplane.api;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.connection.Message;
import org.springframework.data.redis.connection.MessageListener;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.http.MediaType;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.stream.Collectors;

/**
 * Provides Server-Sent Event (SSE) streams for real-time execution monitoring.
 *
 * Two endpoints:
 *   GET /api/v1/events/stream                                — global stream (all executions, for dashboard)
 *   GET /api/v1/workflow-executions/{executionId}/events     — per-workflow stream (for e-commerce order tracking)
 *
 * Events are published to Redis by TaskExecutionStateMachine and WorkflowExecutionStateMachine,
 * then routed here via the MessageListener callback.
 *
 * Limitation: Single-instance SSE only. For multi-instance deployments, each instance would
 * need its own Redis Streams consumer group. Document this as a known limitation.
 */
@RestController
public class LiveEventController implements MessageListener {

    private static final Logger log = LoggerFactory.getLogger(LiveEventController.class);
    private static final int MAX_EMITTERS_PER_WORKFLOW = 10;

    private final RedisTemplate<String, Object> redisTemplate;
    private final ObjectMapper objectMapper = com.fasterxml.jackson.databind.json.JsonMapper.builder().findAndAddModules().build();

    // Global emitters — receive all events (used by the orchestration dashboard)
    private final CopyOnWriteArrayList<SseEmitter> globalEmitters = new CopyOnWriteArrayList<>();

    // In-memory bounded cache for last-event-id recovery
    private final CopyOnWriteArrayList<String> recentEventsCache = new CopyOnWriteArrayList<>();
    private static final int MAX_CACHE_SIZE = 200;

    // Per-workflow emitters — keyed by workflowExecutionId (used by e-commerce order tracking)
    private final ConcurrentHashMap<String, CopyOnWriteArrayList<SseEmitter>> workflowEmitters = new ConcurrentHashMap<>();

    // Per-user emitters — keyed by userId
    private final ConcurrentHashMap<String, CopyOnWriteArrayList<SseEmitter>> userEmitters = new ConcurrentHashMap<>();

    public LiveEventController(RedisTemplate<String, Object> redisTemplate) {
        this.redisTemplate = redisTemplate;
    }

    // -------------------------------------------------------------------------
    // User Notification SSE Stream
    // -------------------------------------------------------------------------
    @GetMapping(path = "/api/v1/notifications/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter streamUserNotifications(@RequestHeader(value = "X-User-ID", required = false) String headerUserId) {
        // Fallback to "system" for operators if userId is not provided
        String userId = (headerUserId != null && !headerUserId.isBlank()) ? headerUserId : "system";

        CopyOnWriteArrayList<SseEmitter> emitters = userEmitters.computeIfAbsent(
                userId, k -> new CopyOnWriteArrayList<>());

        if (emitters.size() >= MAX_EMITTERS_PER_WORKFLOW) {
            SseEmitter oldest = emitters.isEmpty() ? null : emitters.get(0);
            if (oldest != null) {
                emitters.remove(oldest);
                try { oldest.complete(); } catch (Exception ignored) { org.slf4j.LoggerFactory.getLogger(this.getClass()).error("Exception ignored", ignored); }
            }
        }

        SseEmitter emitter = new SseEmitter(3600000L);
        emitters.add(emitter);

        emitter.onCompletion(() -> { emitters.remove(emitter); if (emitters.isEmpty()) userEmitters.remove(userId); });
        emitter.onTimeout(() -> { emitters.remove(emitter); if (emitters.isEmpty()) userEmitters.remove(userId); });
        emitter.onError((e) -> { emitters.remove(emitter); if (emitters.isEmpty()) userEmitters.remove(userId); });

        try {
            emitter.send(SseEmitter.event().name("connected").data("{\"message\":\"Notification stream connected\"}"));
        } catch (IOException e) {
            log.warn("Failed to send initial SSE confirmation for user {}: {}", userId, e.getMessage());
        }

        return emitter;
    }

    // -------------------------------------------------------------------------
    // Global SSE Stream — used by the main orchestration dashboard
    // -------------------------------------------------------------------------
    @GetMapping(path = "/api/v1/events/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter streamEvents(@RequestHeader(value = "Last-Event-ID", required = false) String lastEventId) {
        SseEmitter emitter = new SseEmitter(3600000L); // 1 hour timeout
        globalEmitters.add(emitter);

        emitter.onCompletion(() -> globalEmitters.remove(emitter));
        emitter.onTimeout(() -> globalEmitters.remove(emitter));
        emitter.onError((e) -> globalEmitters.remove(emitter));

        log.debug("Global SSE client connected. Total: {}", globalEmitters.size());

        // Flush response headers immediately so EventSource.onopen fires without waiting for heartbeat
        try {
            emitter.send(SseEmitter.event()
                    .name("connected")
                    .data("{\"type\":\"connected\",\"message\":\"Global event stream connected\"}"));
        } catch (IOException e) {
            globalEmitters.remove(emitter);
            return emitter;
        }

        // Last-Event-ID recovery
        if (lastEventId != null && !recentEventsCache.isEmpty()) {
            boolean found = false;
            for (String cachedEvent : recentEventsCache) {
                try {
                    JsonNode json = objectMapper.readTree(cachedEvent);
                    String evId = json.path("eventId").asText(null);
                    
                    if (found) {
                        emitter.send(SseEmitter.event().id(evId != null ? evId : UUID.randomUUID().toString()).data(cachedEvent));
                    } else if (lastEventId.equals(evId)) {
                        found = true;
                    }
                } catch (Exception e) {
                    // ignore parse errors in cache
                }
            }
        }

        return emitter;
    }

    // -------------------------------------------------------------------------
    // Event Tracking Endpoints — accepts events from internal/external sources
    // and publishes them to Redis for distribution
    // -------------------------------------------------------------------------
    @org.springframework.web.bind.annotation.PostMapping(path = {"/api/v1/events/track", "/internal/v1/events/track"}, consumes = MediaType.APPLICATION_JSON_VALUE)
    public org.springframework.http.ResponseEntity<Void> trackEvent(@org.springframework.web.bind.annotation.RequestBody String eventPayload) {
        try {
            redisTemplate.convertAndSend("orchestration:global:events:track", eventPayload);
            return org.springframework.http.ResponseEntity.ok().build();
        } catch (Exception e) {
            log.error("Failed to track event: {}", e.getMessage());
            return org.springframework.http.ResponseEntity.status(500).build();
        }
    }

    // -------------------------------------------------------------------------
    // Per-Workflow SSE Stream — used by e-commerce order tracking page
    // Streams only events for the specified workflowExecutionId.
    // The e-commerce backend proxy validates session ownership before forwarding here.
    // -------------------------------------------------------------------------
    @GetMapping(path = "/api/v1/workflow-executions/{executionId}/events", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter streamWorkflowEvents(@PathVariable UUID executionId) {
        String execId = executionId.toString();

        CopyOnWriteArrayList<SseEmitter> execEmitters = workflowEmitters.computeIfAbsent(
                execId, k -> new CopyOnWriteArrayList<>());

        // Guard against unbounded emitter growth (e.g. multiple tabs/refreshes)
        if (execEmitters.size() >= MAX_EMITTERS_PER_WORKFLOW) {
            log.warn("Emitter limit ({}) reached for workflow {}. Replacing oldest.", MAX_EMITTERS_PER_WORKFLOW, execId);
            SseEmitter oldest = execEmitters.isEmpty() ? null : execEmitters.get(0);
            if (oldest != null) {
                execEmitters.remove(oldest);
                try { oldest.complete(); } catch (Exception ignored) { org.slf4j.LoggerFactory.getLogger(this.getClass()).error("Exception ignored", ignored); }
            }
        }

        SseEmitter emitter = new SseEmitter(3600000L);
        execEmitters.add(emitter);

        emitter.onCompletion(() -> {
            execEmitters.remove(emitter);
            if (execEmitters.isEmpty()) {
                workflowEmitters.remove(execId);
            }
        });
        emitter.onTimeout(() -> {
            execEmitters.remove(emitter);
            if (execEmitters.isEmpty()) {
                workflowEmitters.remove(execId);
            }
        });
        emitter.onError((e) -> {
            execEmitters.remove(emitter);
            if (execEmitters.isEmpty()) {
                workflowEmitters.remove(execId);
            }
        });

        log.info("Workflow SSE client connected for execution {}. Listeners: {}", execId, execEmitters.size());

        // Send immediate confirmation so the client knows the connection is live
        try {
            emitter.send(SseEmitter.event()
                    .name("connected")
                    .data("{\"workflowExecutionId\":\"" + execId + "\",\"message\":\"Tracking stream connected\"}"));
        } catch (IOException e) {
            log.warn("Failed to send initial SSE confirmation for workflow {}: {}", execId, e.getMessage());
        }

        return emitter;
    }

    // -------------------------------------------------------------------------
    // Redis Message Listener — routes incoming events to global and per-workflow emitters
    // -------------------------------------------------------------------------
    @Override
    public void onMessage(Message message, byte[] pattern) {
        String eventData = new String(message.getBody());
        String eventId = UUID.randomUUID().toString();
        String eventType = "UNKNOWN";
        String workflowExecutionId = null;

        try {
            JsonNode json = objectMapper.readTree(eventData);
            if (json.has("eventId")) {
                eventId = json.get("eventId").asText();
            }
            if (json.has("eventType")) {
                eventType = json.get("eventType").asText();
            }
            if (json.has("workflowExecutionId")) {
                workflowExecutionId = json.get("workflowExecutionId").asText();
            }
            
            recentEventsCache.add(eventData);
            if (recentEventsCache.size() > MAX_CACHE_SIZE) {
                recentEventsCache.remove(0);
            }
        } catch (Exception e) {
            log.debug("Could not parse event data: {}", e.getMessage());
        }

        // Broadcast to all global emitters as default 'message' events so EventSource.onmessage works uniformly
        broadcastJsonEvent(globalEmitters, eventId, null, eventData);

        // Route to execution-specific emitters if this event carries a matching executionId
        if (!workflowEmitters.isEmpty() && workflowExecutionId != null) {
            CopyOnWriteArrayList<SseEmitter> targets = workflowEmitters.get(workflowExecutionId);
            if (targets != null && !targets.isEmpty()) {
                broadcastJsonEvent(targets, eventId, "execution-update", eventData);
            }
        }

        // Route notification events to specific user emitters
        if (eventType.startsWith("NOTIFICATION_")) {
            String userId = null;
            try {
                JsonNode json = objectMapper.readTree(eventData);
                if (json.has("userId")) {
                    userId = json.get("userId").asText();
                }
            } catch (Exception ignored) { org.slf4j.LoggerFactory.getLogger(this.getClass()).error("Exception ignored", ignored); }
            
            if (userId != null && !userEmitters.isEmpty()) {
                CopyOnWriteArrayList<SseEmitter> targets = userEmitters.get(userId);
                if (targets != null && !targets.isEmpty()) {
                    broadcastJsonEvent(targets, eventId, null, eventData);
                }
            }
        }
    }

    private void broadcastJsonEvent(CopyOnWriteArrayList<SseEmitter> emitters, String eventId, String eventName, String data) {
        for (SseEmitter emitter : emitters) {
            try {
                SseEmitter.SseEventBuilder builder = SseEmitter.event().id(eventId).data(data);
                if (eventName != null) {
                    builder = builder.name(eventName);
                }
                emitter.send(builder);
            } catch (IOException | IllegalStateException e) {
                emitters.remove(emitter);
            }
        }
    }

    // -------------------------------------------------------------------------
    // Heartbeat — keeps SSE connections alive through proxies and load balancers
    // -------------------------------------------------------------------------
    @Scheduled(fixedDelay = 30000)
    public void sendHeartbeat() {
        String heartbeat = "{\"type\":\"heartbeat\",\"timestamp\":\"" + java.time.Instant.now() + "\"}";

        sendHeartbeatToList(globalEmitters, heartbeat);
        workflowEmitters.forEach((execId, emitters) -> sendHeartbeatToList(emitters, heartbeat));
        userEmitters.forEach((uid, emitters) -> sendHeartbeatToList(emitters, heartbeat));
    }

    private void sendHeartbeatToList(CopyOnWriteArrayList<SseEmitter> emitters, String heartbeat) {
        for (SseEmitter emitter : emitters) {
            try {
                emitter.send(SseEmitter.event().name("heartbeat").data(heartbeat));
            } catch (IOException | IllegalStateException e) {
                emitters.remove(emitter);
            }
        }
    }
}
