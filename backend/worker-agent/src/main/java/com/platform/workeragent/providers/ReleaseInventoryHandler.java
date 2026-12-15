package com.platform.workeragent.providers;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.NotBlank;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import org.springframework.web.client.RestTemplate;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpEntity;
import org.springframework.http.MediaType;
import org.springframework.beans.factory.annotation.Value;

@Component
public class ReleaseInventoryHandler extends BaseValidatingTaskHandler<ReleaseInventoryHandler.Input, ReleaseInventoryHandler.Output> {
    @Value("${SHOPSPHERE_API_URL:http://localhost:3001}")
    private String shopSphereApiUrl;

    @Value("${PLATFORM_TENANT_ID:11111111-1111-1111-1111-111111111111}")
    private String tenantId;

    private final RestTemplate restTemplate;

    public ReleaseInventoryHandler(RestTemplate restTemplate) {
        super(Input.class, Output.class);
        this.restTemplate = restTemplate;
    }

    @Override
    public String getTaskType() { return "release_inventory_compensation"; }

    public record Input(
        @NotBlank String orderId
    ) {}

    public record Output(
        @NotBlank String orderId,
        @NotBlank String releaseStatus,
        String releasedAt
    ) {}

    @Override
    protected Output executeBusinessLogic(Input input, TaskExecutionContext context) throws Exception {
        context.reportProgress(10);

        String orderId = input.orderId();

        String endpoint = shopSphereApiUrl + "/internal/v1/inventory/release";
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.set("X-Tenant-ID", tenantId);

        Map<String, Object> requestBody = new HashMap<>();
        requestBody.put("orderId", orderId);

        HttpEntity<Map<String, Object>> request = new HttpEntity<>(requestBody, headers);
        
        try {
            JsonNode responseNode = restTemplate.postForObject(endpoint, request, JsonNode.class);
            if (responseNode != null) {
                context.logStructured("INFO", "INVENTORY_RELEASED", "Inventory released", Map.of("status", responseNode.path("status").asText()));
                context.reportProgress(100);

                return new Output(
                    orderId,
                    responseNode.path("status").asText(),
                    Instant.now().toString()
                );
            }
        } catch (Exception ex) {
            context.logStructured("WARN", "API_ERROR", "Failed to release, ignoring error", Map.of("error", ex.getMessage()));
            return new Output(
                orderId,
                "IGNORED_ERROR",
                Instant.now().toString()
            );
        }
        
        return new Output(
            orderId,
            "EMPTY_RESPONSE",
            Instant.now().toString()
        );
    }
}
