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
public class FraudRiskCheckHandler extends BaseValidatingTaskHandler<FraudRiskCheckHandler.Input, FraudRiskCheckHandler.Output> {
    @Value("${SHOPSPHERE_API_URL:http://localhost:3001}")
    private String shopSphereApiUrl;

    @Value("${PLATFORM_TENANT_ID:11111111-1111-1111-1111-111111111111}")
    private String tenantId;

    private final RestTemplate restTemplate;

    public FraudRiskCheckHandler(RestTemplate restTemplate) {
        super(Input.class, Output.class);
        this.restTemplate = restTemplate;
    }

    @Override
    public String getTaskType() { return "fraud_risk_check"; }

    public record Input(
        @NotBlank String orderId,
        String sessionId,
        double totalAmount,
        Boolean simulatePaymentFailure,
        Boolean hasRestrictedItems
    ) {}

    public record Output(
        @NotBlank String orderId,
        @NotBlank String riskStatus,
        @NotBlank String riskScore,
        @NotBlank String riskLevel,
        String riskCheckId,
        String checkedAt,
        String ruleVersion,
        String manualReviewRequired,
        String reasonCodes
    ) {}

    @Override
    protected Output executeBusinessLogic(Input input, TaskExecutionContext context) throws Exception {
        context.reportProgress(10);

        String orderId = input.orderId();
        boolean forceReject = input.simulatePaymentFailure() != null ? input.simulatePaymentFailure() : false;
        boolean hasRestrictedItems = input.hasRestrictedItems() != null ? input.hasRestrictedItems() : false;

        String endpoint = shopSphereApiUrl + "/internal/v1/fraud/" + orderId;
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.set("X-Tenant-ID", tenantId);

        Map<String, Object> requestBody = new HashMap<>();
        requestBody.put("hasRestrictedItems", hasRestrictedItems);

        HttpEntity<Map<String, Object>> request = new HttpEntity<>(requestBody, headers);
        
        try {
            JsonNode responseNode = restTemplate.postForObject(endpoint, request, JsonNode.class);
            if (responseNode != null) {
                String decision = responseNode.path("decision").asText();
                int riskScore = responseNode.path("riskScore").asInt();
                String riskLevel = responseNode.path("riskLevel").asText();
                
                context.logStructured("INFO", "RISK_SCORE_RECEIVED", "Risk score received", Map.of("riskScore", riskScore, "riskLevel", riskLevel));
                context.reportProgress(80);
                
                String ruleVersion = responseNode.path("ruleVersion").asText("1.0.0");
                boolean manualReviewRequired = responseNode.path("manualReviewRequired").asBoolean(false);
                String reasonCodes = "";
                if (responseNode.has("reasonCodes") && responseNode.get("reasonCodes").isArray()) {
                    reasonCodes = responseNode.get("reasonCodes").toString();
                }
                
                if ("REJECT".equals(decision) || forceReject) {
                    context.logStructured("ERROR", "FRAUD_REJECTED", "Order rejected by fraud check", Map.of("riskScore", riskScore));
                    throw new RuntimeException("Order rejected by fraud check (score=" + riskScore + ")");
                }

                context.reportProgress(100);
                
                return new Output(
                    orderId,
                    decision,
                    String.valueOf(riskScore),
                    riskLevel,
                    responseNode.path("riskCheckId").asText(),
                    responseNode.path("checkedAt").asText(Instant.now().toString()),
                    ruleVersion,
                    String.valueOf(manualReviewRequired),
                    reasonCodes
                );
            }
        } catch (Exception ex) {
            context.logStructured("ERROR", "API_ERROR", "Backend fraud check failed", Map.of("error", ex.getMessage()));
            throw ex;
        }
        throw new RuntimeException("Backend returned empty response");
    }
}
