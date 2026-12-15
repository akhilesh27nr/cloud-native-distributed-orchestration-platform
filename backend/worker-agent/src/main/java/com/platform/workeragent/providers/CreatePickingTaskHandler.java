package com.platform.workeragent.providers;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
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
public class CreatePickingTaskHandler extends BaseValidatingTaskHandler<CreatePickingTaskHandler.Input, CreatePickingTaskHandler.Output> {
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Value("${SHOPSPHERE_API_URL:http://localhost:3001}")
    private String shopSphereApiUrl;

    @Value("${PLATFORM_TENANT_ID:11111111-1111-1111-1111-111111111111}")
    private String tenantId;

    private final RestTemplate restTemplate;

    public CreatePickingTaskHandler(RestTemplate restTemplate) {
        super(Input.class, Output.class);
        this.restTemplate = restTemplate;
    }

    @Override
    public String getTaskType() { return "create_picking_task"; }

    public record Input(
        @NotBlank String orderId,
        JsonNode items,
        JsonNode reservations
    ) {}

    public record Output(
        @NotBlank String orderId,
        @NotBlank String pickingId,
        @NotBlank String pickingStatus,
        String itemCount,
        String workerId,
        String durationMs,
        String createdAt
    ) {}

    @Override
    protected Output executeBusinessLogic(Input input, TaskExecutionContext context) throws Exception {
        context.reportProgress(10);
        long startTime = System.currentTimeMillis();

        String orderId = input.orderId();
        JsonNode items = input.items();

        int itemCount = (items != null && items.isArray()) ? items.size() : 0;
        String warehouseId = "W-001";
        
        List<Map<String, Object>> requestItems = new ArrayList<>();
        if (items != null && items.isArray()) {
            for (int i = 0; i < itemCount; i++) {
                JsonNode item = items.get(i);
                String productId = item.path("productId").asText("UNKNOWN");
                String variantId = item.path("variantId").asText("var_1");
                int reservedQty = item.path("quantity").asInt(0);
                
                int pickedQty = reservedQty;
                
                Map<String, Object> reqItem = new HashMap<>();
                reqItem.put("productId", productId);
                reqItem.put("variantId", variantId);
                reqItem.put("sku", item.path("sku").asText("SKU-" + productId));
                reqItem.put("reservedQuantity", reservedQty);
                reqItem.put("pickedQuantity", pickedQty);
                requestItems.add(reqItem);
                
                context.logStructured("INFO", "ITEM_PICKED", "Item picked", Map.of("productId", productId, "pickedQty", pickedQty));
            }
        }

        context.reportProgress(60);

        long durationMs = System.currentTimeMillis() - startTime;
        String workerId = "JAVA_WORKER-" + UUID.randomUUID().toString().substring(0, 5);
        int attemptNumber = 1;

        String endpoint = shopSphereApiUrl + "/internal/v1/fulfillment/pick";
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.set("X-Tenant-ID", tenantId);

        Map<String, Object> requestBody = new HashMap<>();
        requestBody.put("orderId", orderId);
        requestBody.put("warehouseId", warehouseId);
        requestBody.put("workerId", workerId);
        requestBody.put("attemptNumber", attemptNumber);
        requestBody.put("durationMs", durationMs);
        requestBody.put("items", requestItems);

        HttpEntity<Map<String, Object>> request = new HttpEntity<>(requestBody, headers);
        
        try {
            JsonNode responseNode = restTemplate.postForObject(endpoint, request, JsonNode.class);
            if (responseNode != null) {
                String pickingTaskId = responseNode.path("pickingTaskId").asText();
                context.logStructured("INFO", "MANIFEST_DISPATCHED", "Manifest dispatched to warehouse", Map.of("pickingTaskId", pickingTaskId));
                context.reportProgress(100);

                return new Output(
                    orderId,
                    pickingTaskId,
                    "CREATED",
                    String.valueOf(itemCount),
                    workerId,
                    String.valueOf(durationMs),
                    Instant.now().toString()
                );
            }
        } catch (HttpStatusCodeException ex) {
            String responseBody = ex.getResponseBodyAsString();
            String errorCode = "PICKING_FAILED";
            String errorMessage = "Picking failed: " + ex.getMessage();

            try {
                JsonNode errorNode = objectMapper.readTree(responseBody);
                if (errorNode.has("error")) {
                    JsonNode err = errorNode.get("error");
                    if (err.has("code")) errorCode = err.get("code").asText();
                    if (err.has("message")) errorMessage = err.get("message").asText();
                }
            } catch (Exception parseEx) {}

            context.logStructured("ERROR", "PICKING_FAILED", errorMessage, Map.of("errorCode", errorCode));
            throw new RuntimeException(errorMessage);
        } catch (Exception ex) {
            context.logStructured("ERROR", "API_ERROR", "Backend API failed", Map.of("error", ex.getMessage()));
            throw ex;
        }
        throw new RuntimeException("Backend returned empty response");
    }
}
