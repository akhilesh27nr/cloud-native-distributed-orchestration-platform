package com.platform.workeragent.providers;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.NotBlank;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.Map;
import java.util.HashMap;
import org.springframework.web.client.RestTemplate;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpEntity;
import org.springframework.http.MediaType;
import org.springframework.beans.factory.annotation.Value;

@Component
public class OrderFailureHandler extends BaseValidatingTaskHandler<OrderFailureHandler.Input, OrderFailureHandler.Output> {
    @Value("${SHOPSPHERE_API_URL:http://localhost:3001}")
    private String shopSphereApiUrl;

    @Value("${PLATFORM_TENANT_ID:11111111-1111-1111-1111-111111111111}")
    private String tenantId;

    private final RestTemplate restTemplate;

    public OrderFailureHandler(RestTemplate restTemplate) {
        super(Input.class, Output.class);
        this.restTemplate = restTemplate;
    }

    @Override
    public String getTaskType() { return "order_failure_compensation"; }

    public record Input(
        @NotBlank String orderId,
        String failureMessage,
        String failureCode,
        String failureCategory,
        String failedNodeId,
        String failedExecutionId,
        Boolean retryable,
        Integer version
    ) {}

    public record Output(
        String failureStatus
    ) {}

    @Override
    protected Output executeBusinessLogic(Input input, TaskExecutionContext context) throws Exception {
        context.reportProgress(10);

        String orderId = input.orderId();
        String message = input.failureMessage() != null ? input.failureMessage() : "Workflow step failed";
        String code = input.failureCode() != null ? input.failureCode() : "WORKFLOW_ERROR";
        String category = input.failureCategory() != null ? input.failureCategory() : "SYSTEM";
        String failedNodeId = input.failedNodeId();
        String failedExecutionId = input.failedExecutionId();
        boolean retryable = input.retryable() != null ? input.retryable() : false;

        String endpoint = shopSphereApiUrl + "/api/v1/orders/" + orderId + "/fail";
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.set("X-Tenant-ID", tenantId);

        Map<String, Object> requestBody = new HashMap<>();
        requestBody.put("failureCode", code);
        requestBody.put("failureCategory", category);
        requestBody.put("message", message);
        requestBody.put("failedNodeId", failedNodeId);
        requestBody.put("failedExecutionId", failedExecutionId);
        requestBody.put("workerId", context.getRequest().getExecutionId().toString());
        requestBody.put("retryable", retryable);

        HttpEntity<Map<String, Object>> request = new HttpEntity<>(requestBody, headers);

        try {
            restTemplate.postForEntity(endpoint, request, Map.class);
            context.logStructured("INFO", "FAILURE_RECORDED", "Recorded failure details", Map.of("orderId", orderId));
        } catch (Exception ex) {
            context.logStructured("WARN", "FAILURE_RECORD_ERROR", "Failed to record failure details", Map.of("error", ex.getMessage()));
        }

        if (input.version() != null) {
            int version = input.version();
            String statusEndpoint = shopSphereApiUrl + "/api/v1/orders/" + orderId + "/status";
            Map<String, Object> statusReq = new HashMap<>();
            statusReq.put("version", version);
            statusReq.put("status", "FAILED");
            try {
                restTemplate.postForEntity(statusEndpoint, new HttpEntity<>(statusReq, headers), Map.class);
                context.logStructured("INFO", "STATUS_UPDATED", "Updated order status to FAILED", Map.of("orderId", orderId));
            } catch (Exception ex) {
                context.logStructured("WARN", "STATUS_UPDATE_ERROR", "Failed to update order status", Map.of("error", ex.getMessage()));
            }
        }

        context.reportProgress(100);

        return new Output("Failure recorded");
    }
}
