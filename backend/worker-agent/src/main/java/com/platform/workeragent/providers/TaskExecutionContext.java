package com.platform.workeragent.providers;

import com.platform.executionspi.TaskExecutionRequest;
import java.util.function.BiConsumer;
import java.util.function.Consumer;

public class TaskExecutionContext {
    private final TaskExecutionRequest request;
    private final BiConsumer<String, String> logCallback; // (logContent, streamType)
    private final Consumer<Integer> progressCallback; // percent
    private volatile boolean cancelled = false;

    public TaskExecutionContext(TaskExecutionRequest request, 
                                BiConsumer<String, String> logCallback, 
                                Consumer<Integer> progressCallback) {
        this.request = request;
        this.logCallback = logCallback;
        this.progressCallback = progressCallback;
    }

    public TaskExecutionRequest getRequest() {
        return request;
    }

    public void logStdout(String line) {
        logCallback.accept(line, "STDOUT");
    }

    public void logStderr(String line) {
        logCallback.accept(line, "STDERR");
    }

    public void logSystem(String line) {
        logCallback.accept(line, "SYSTEM");
    }

    public void logStructured(String level, String event, String message, java.util.Map<String, Object> additionalContext) {
        try {
            com.fasterxml.jackson.databind.ObjectMapper mapper = new com.fasterxml.jackson.databind.ObjectMapper();
            com.fasterxml.jackson.databind.node.ObjectNode logNode = mapper.createObjectNode();
            
            logNode.put("timestamp", java.time.Instant.now().toString());
            logNode.put("level", level);
            logNode.put("event", event);
            logNode.put("message", message);
            
            if (request != null) {
                logNode.put("taskExecutionId", request.getExecutionId() != null ? request.getExecutionId().toString() : null);
                logNode.put("handlerName", request.getHandlerKey());
                logNode.put("orderId", request.getOrderId());
                logNode.put("businessReference", request.getBusinessReferenceId());
                logNode.put("tenantId", request.getCustomerId()); // We map customerId as tenant for now, or just don't log if null
                logNode.put("correlationId", org.slf4j.MDC.get("correlationId"));
            }

            if (additionalContext != null && !additionalContext.isEmpty()) {
                com.fasterxml.jackson.databind.node.ObjectNode ctxNode = mapper.valueToTree(additionalContext);
                logNode.set("context", mapper.readTree(LogScrubber.scrub(ctxNode)));
            }
            
            String jsonLog = mapper.writeValueAsString(logNode);
            logCallback.accept(jsonLog, "STRUCTURED");
        } catch (Exception e) {
            logStderr("Failed to serialize structured log: " + e.getMessage());
        }
    }

    public void reportProgress(int percent) {
        progressCallback.accept(percent);
    }

    public boolean isCancelled() {
        return cancelled;
    }

    public void setCancelled(boolean cancelled) {
        this.cancelled = cancelled;
    }
}
