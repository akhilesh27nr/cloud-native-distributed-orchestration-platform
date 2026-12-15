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
import com.platform.workeragent.client.ShopSphereClient;

@Component
public class DispatchPackageHandler extends BaseValidatingTaskHandler<DispatchPackageHandler.Input, DispatchPackageHandler.Output> {
    private final RestTemplate restTemplate;
    private final ShopSphereClient shopSphereClient;

    @Value("${SHOPSPHERE_API_URL:http://localhost:3001}")
    private String shopSphereApiUrl;

    @Value("${PLATFORM_TENANT_ID:11111111-1111-1111-1111-111111111111}")
    private String tenantId;

    public DispatchPackageHandler(RestTemplate restTemplate, ShopSphereClient shopSphereClient) {
        super(Input.class, Output.class);
        this.restTemplate = restTemplate;
        this.shopSphereClient = shopSphereClient;
    }

    @Override
    public String getTaskType() { return "dispatch_package"; }

    public record Input(
        @NotBlank String orderId,
        @NotBlank String packageId,
        @NotBlank String trackingId,
        Boolean simulateShippingFailure
    ) {}

    public record Output(
        @NotBlank String orderId,
        @NotBlank String packageId,
        @NotBlank String trackingId,
        @NotBlank String dispatchRef,
        @NotBlank String dispatchStatus,
        @NotBlank String carrier,
        String dispatchedAt
    ) {}

    @Override
    protected Output executeBusinessLogic(Input input, TaskExecutionContext context) throws Exception {
        context.reportProgress(10);

        String orderId = input.orderId();
        String packageId = input.packageId();
        String trackingId = input.trackingId();
        boolean simulateFailure = input.simulateShippingFailure() != null ? input.simulateShippingFailure() : false;

        String endpoint = shopSphereApiUrl + "/internal/v1/shipments/dispatch";
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.set("X-Tenant-ID", tenantId);

        Map<String, Object> requestBody = new HashMap<>();
        requestBody.put("orderId", orderId);
        requestBody.put("packageId", packageId);
        requestBody.put("trackingId", trackingId);
        requestBody.put("simulateFailure", simulateFailure);

        HttpEntity<Map<String, Object>> request = new HttpEntity<>(requestBody, headers);
        
        try {
            JsonNode responseNode = restTemplate.postForObject(endpoint, request, JsonNode.class);
            if (responseNode != null) {
                boolean idempotent = responseNode.path("idempotent").asBoolean(false);
                String dispatchRef = responseNode.path("trackingId").asText();
                if (idempotent) {
                    context.logStructured("INFO", "ALREADY_DISPATCHED", "Order already dispatched (idempotent)", Map.of("orderId", orderId));
                } else {
                    context.logStructured("INFO", "DISPATCHED", "Carrier pickup confirmed", Map.of("trackingId", dispatchRef));
                    
                    Map<String, Object> deliveryReq = new HashMap<>();
                    deliveryReq.put("orderId", orderId);
                    deliveryReq.put("packageId", packageId);
                    deliveryReq.put("trackingId", dispatchRef);
                    
                    String newTrackingId = shopSphereClient.createDelivery(deliveryReq);
                    if (newTrackingId != null) {
                        context.logStructured("INFO", "DELIVERY_RECORD_CREATED", "Created delivery record", Map.of("trackingId", newTrackingId));
                    } else {
                        throw new RuntimeException("Failed to contact ShopSphere API to create delivery. Circuit breaker may be open.");
                    }
                }
                context.reportProgress(100);

                return new Output(
                    orderId,
                    packageId,
                    dispatchRef,
                    dispatchRef,
                    responseNode.path("dispatchStatus").asText("DISPATCHED"),
                    "ShopSphere Logistics",
                    responseNode.path("processedAt").asText(Instant.now().toString())
                );
            }
        } catch (Exception ex) {
            context.logStructured("ERROR", "API_ERROR", "Backend shipping API failed", Map.of("error", ex.getMessage()));
            throw ex;
        }
        throw new RuntimeException("Backend returned empty response");
    }
}
