package com.platform.workeragent.providers;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.NotBlank;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.*;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.RestTemplate;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpEntity;
import org.springframework.http.MediaType;
import org.springframework.beans.factory.annotation.Value;

@Component
public class ReserveInventoryHandler extends BaseValidatingTaskHandler<ReserveInventoryHandler.Input, ReserveInventoryHandler.Output> {
    @Value("${SHOPSPHERE_API_URL:http://localhost:3001}")
    private String shopSphereApiUrl;

    @Value("${PLATFORM_TENANT_ID:11111111-1111-1111-1111-111111111111}")
    private String tenantId;

    private final RestTemplate restTemplate;

    public ReserveInventoryHandler(RestTemplate restTemplate) {
        super(Input.class, Output.class);
        this.restTemplate = restTemplate;
    }

    @Override
    public String getTaskType() { return "reserve_inventory"; }

    public record Input(
        @NotBlank String orderId,
        Boolean simulateInventoryFailure,
        JsonNode items
    ) {}

    public record Output(
        @NotBlank String orderId,
        @NotBlank String inventoryStatus,
        JsonNode reservations,
        String reservedAt
    ) {}

    @Override
    protected Output executeBusinessLogic(Input input, TaskExecutionContext context) throws Exception {
        context.reportProgress(5);

        String orderId = input.orderId();
        boolean simulateFailure = input.simulateInventoryFailure() != null ? input.simulateInventoryFailure() : false;
        JsonNode items = input.items();

        if (simulateFailure) {
            context.logStructured("ERROR", "INSUFFICIENT_STOCK", "Simulated stock shortage", Map.of("orderId", orderId));
            throw new RuntimeException("Insufficient stock - inventory reservation failed");
        }

        int itemCount = (items != null && items.isArray()) ? items.size() : 0;
        context.logStructured("INFO", "RESERVING_INVENTORY", "Reserving product line(s)", Map.of("orderId", orderId, "itemCount", itemCount));

        String endpoint = shopSphereApiUrl + "/internal/v1/inventory/reserve";
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.set("X-Tenant-ID", tenantId);

        Map<String, Object> requestBody = new HashMap<>();
        requestBody.put("orderId", orderId);
        
        java.util.List<Map<String, Object>> requestItems = new java.util.ArrayList<>();
        if (items != null && items.isArray()) {
            for (int i = 0; i < itemCount; i++) {
                JsonNode item = items.get(i);
                Map<String, Object> reqItem = new HashMap<>();
                reqItem.put("productId", item.path("productId").asText());
                reqItem.put("variantId", item.path("variantId").asText("var_1"));
                reqItem.put("warehouseId", item.path("warehouseId").asText("BLR-WH-01"));
                reqItem.put("quantity", item.path("quantity").asInt(0));
                requestItems.add(reqItem);
            }
        }
        requestBody.put("items", requestItems);

        HttpEntity<Map<String, Object>> request = new HttpEntity<>(requestBody, headers);
        
        try {
            JsonNode responseNode = restTemplate.postForObject(endpoint, request, JsonNode.class);
            if (responseNode != null) {
                context.logStructured("INFO", "RESERVATION_COMPLETED", "Reservation completed", Map.of("orderId", orderId));
                context.reportProgress(100);

                return new Output(
                    orderId,
                    "RESERVED",
                    responseNode.path("reservations"),
                    Instant.now().toString()
                );
            }
        } catch (HttpStatusCodeException ex) {
            String responseBody = ex.getResponseBodyAsString();
            String errorCode = "RESERVATION_FAILED";
            String errorMessage = "Reservation failed: " + ex.getMessage();

            try {
                JsonNode errorNode = objectMapper.readTree(responseBody);
                if (errorNode.has("error")) {
                    JsonNode err = errorNode.get("error");
                    if (err.has("code")) errorCode = err.get("code").asText();
                    if (err.has("message")) errorMessage = err.get("message").asText();
                }
            } catch (Exception parseEx) {}

            context.logStructured("ERROR", "RESERVATION_FAILED", errorMessage, Map.of("errorCode", errorCode));
            throw new RuntimeException(errorMessage);
        } catch (Exception ex) {
            context.logStructured("ERROR", "API_ERROR", "Backend reservation API failed", Map.of("error", ex.getMessage()));
            throw ex;
        }
        throw new RuntimeException("Backend returned empty response");
    }
}
