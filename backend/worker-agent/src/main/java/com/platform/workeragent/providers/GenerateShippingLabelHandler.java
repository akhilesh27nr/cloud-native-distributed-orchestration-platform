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
import java.util.UUID;

@Component
public class GenerateShippingLabelHandler extends BaseValidatingTaskHandler<GenerateShippingLabelHandler.Input, GenerateShippingLabelHandler.Output> {
    @Value("${SHOPSPHERE_API_URL:http://localhost:3001}")
    private String shopSphereApiUrl;

    @Value("${PLATFORM_TENANT_ID:11111111-1111-1111-1111-111111111111}")
    private String tenantId;

    private final RestTemplate restTemplate;

    public GenerateShippingLabelHandler(RestTemplate restTemplate) {
        super(Input.class, Output.class);
        this.restTemplate = restTemplate;
    }

    @Override
    public String getTaskType() { return "generate_shipping_label"; }

    public record Input(
        @NotBlank String orderId,
        @NotBlank String packageId,
        Boolean simulateShippingFailure
    ) {}

    public record Output(
        @NotBlank String orderId,
        @NotBlank String packageId,
        @NotBlank String trackingId,
        @NotBlank String labelUrl,
        @NotBlank String carrier,
        String createdAt
    ) {}

    @Override
    protected Output executeBusinessLogic(Input input, TaskExecutionContext context) throws Exception {
        context.reportProgress(20);

        String orderId = input.orderId();
        String packageId = input.packageId();
        boolean simulateFailure = input.simulateShippingFailure() != null ? input.simulateShippingFailure() : false;

        String endpoint = shopSphereApiUrl + "/internal/v1/shipments/label";
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.set("X-Tenant-ID", tenantId);

        Map<String, Object> requestBody = new HashMap<>();
        requestBody.put("orderId", orderId);
        requestBody.put("packageId", packageId);
        requestBody.put("simulateFailure", simulateFailure);

        HttpEntity<Map<String, Object>> request = new HttpEntity<>(requestBody, headers);
        
        try {
            JsonNode responseNode = restTemplate.postForObject(endpoint, request, JsonNode.class);
            if (responseNode != null) {
                String trackingId = responseNode.path("trackingId").asText();
                String labelUrl = (responseNode.hasNonNull("labelUrl") && !responseNode.path("labelUrl").asText().isBlank())
                        ? responseNode.path("labelUrl").asText()
                        : "https://labels.shopsphere.io/" + (responseNode.hasNonNull("labelId") && !responseNode.path("labelId").asText().isBlank() ? responseNode.path("labelId").asText() : trackingId) + ".pdf";
                String carrier = (responseNode.hasNonNull("carrier") && !responseNode.path("carrier").asText().isBlank())
                        ? responseNode.path("carrier").asText()
                        : "ShopSphere Logistics";
                boolean idempotent = responseNode.path("idempotent").asBoolean(false);
                
                if (idempotent) {
                    context.logStructured("INFO", "ALREADY_GENERATED", "Label already generated (idempotent)", Map.of("trackingId", trackingId));
                } else {
                    context.logStructured("INFO", "LABEL_GENERATED", "Shipping label generated", Map.of("trackingId", trackingId, "carrier", carrier));
                }
                
                context.reportProgress(100);

                return new Output(
                    orderId,
                    packageId,
                    trackingId,
                    labelUrl,
                    carrier,
                    Instant.now().toString()
                );
            }
        } catch (Exception ex) {
            context.logStructured("ERROR", "API_ERROR", "Backend API failed", Map.of("error", ex.getMessage()));
            throw ex;
        }
        throw new RuntimeException("Backend returned empty response");
    }
}
