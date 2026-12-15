package com.platform.workeragent.providers;

import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.Map;

@Component
public class TrackAnalyticsHandler extends BaseValidatingTaskHandler<TrackAnalyticsHandler.Input, TrackAnalyticsHandler.Output> {
    public TrackAnalyticsHandler() {
        super(Input.class, Output.class);
    }

    @Override
    public String getTaskType() { return "track_analytics"; }

    public record Input(
        String eventType,
        String sessionId,
        String businessReferenceId,
        String timestamp
    ) {}

    public record Output(
        String recorded,
        String recordedAt
    ) {}

    @Override
    protected Output executeBusinessLogic(Input input, TaskExecutionContext context) throws Exception {
        if (input == null) {
            context.logStructured("INFO", "EVENT_RECORDED", "Event recorded (no payload)", Map.of());
        } else {
            String eventType = input.eventType() != null ? input.eventType() : "unknown";
            String sessionId = input.sessionId() != null ? input.sessionId() : "";
            String businessReferenceId = input.businessReferenceId() != null ? input.businessReferenceId() : "";
            String timestamp = input.timestamp() != null ? input.timestamp() : Instant.now().toString();
            
            context.logStructured("INFO", "EVENT_RECORDED", "Event recorded", Map.of(
                "type", eventType,
                "session", sessionId,
                "ref", businessReferenceId,
                "at", timestamp
            ));
        }
        
        context.reportProgress(100);
        return new Output(
            "true",
            Instant.now().toString()
        );
    }
}
