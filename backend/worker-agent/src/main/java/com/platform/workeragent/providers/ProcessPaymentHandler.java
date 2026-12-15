package com.platform.workeragent.providers;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.NotBlank;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.Map;
import java.util.HashMap;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.RestTemplate;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpEntity;
import org.springframework.http.MediaType;
import org.springframework.beans.factory.annotation.Value;

@Component
public class ProcessPaymentHandler extends BaseValidatingTaskHandler<ProcessPaymentHandler.Input, ProcessPaymentHandler.Output> {
    @Value("${SHOPSPHERE_API_URL:http://localhost:3001}")
    private String shopSphereApiUrl;

    @Value("${PLATFORM_TENANT_ID:11111111-1111-1111-1111-111111111111}")
    private String tenantId;

    private final RestTemplate restTemplate;

    public ProcessPaymentHandler(RestTemplate restTemplate) {
        super(Input.class, Output.class);
        this.restTemplate = restTemplate;
    }

    @Override
    public String getTaskType() { return "process_payment"; }

    public record Input(
        @NotBlank String orderId,
        double totalAmount,
        String currency,
        String customerEmail,
        Boolean simulatePaymentFailure
    ) {}

    public record Output(
        @NotBlank String orderId,
        @NotBlank String paymentStatus,
        @NotBlank String transactionId,
        String processedAt,
        String amount,
        String currency
    ) {}

    @Override
    protected Output executeBusinessLogic(Input input, TaskExecutionContext context) throws Exception {
        context.reportProgress(5);

        String orderId = input.orderId();
        double totalAmount = input.totalAmount();
        String currency = input.currency() != null ? input.currency() : "INR";
        String customerEmail = input.customerEmail() != null ? input.customerEmail() : "";
        boolean simulateFailure = input.simulatePaymentFailure() != null ? input.simulatePaymentFailure() : false;

        if (totalAmount <= 0) {
            context.logStructured("ERROR", "INVALID_AMOUNT", "Invalid totalAmount", Map.of("totalAmount", totalAmount));
            throw new RuntimeException("Invalid totalAmount");
        }

        String paymentEndpoint = shopSphereApiUrl + "/internal/v1/payments/process";
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.set("X-Tenant-ID", tenantId);

        Map<String, Object> requestBody = new HashMap<>();
        requestBody.put("orderId", orderId);
        requestBody.put("amount", totalAmount);
        requestBody.put("currency", currency);
        requestBody.put("simulatePaymentFailure", simulateFailure);

        HttpEntity<Map<String, Object>> request = new HttpEntity<>(requestBody, headers);
        
        try {
            JsonNode responseNode = restTemplate.postForObject(paymentEndpoint, request, JsonNode.class);
            if (responseNode != null) {
                boolean idempotent = responseNode.path("idempotent").asBoolean(false);
                if (idempotent) {
                    context.logStructured("INFO", "ALREADY_PROCESSED", "Payment already processed", Map.of("orderId", orderId));
                } else {
                    context.logStructured("INFO", "PAYMENT_COMPLETED", "Payment completed successfully", Map.of("transactionId", responseNode.path("transactionId").asText()));
                    if (!customerEmail.isBlank()) {
                        context.logStructured("INFO", "RECEIPT_DESTINATION", "Receipt will be sent to email", Map.of("email", customerEmail));
                    }
                }
                context.reportProgress(100);

                return new Output(
                    orderId,
                    responseNode.path("paymentStatus").asText("APPROVED"),
                    responseNode.path("transactionId").asText(""),
                    responseNode.path("processedAt").asText(Instant.now().toString()),
                    String.valueOf(totalAmount),
                    currency
                );
            }
        } catch (HttpStatusCodeException ex) {
            String responseBody = ex.getResponseBodyAsString();
            String errorCode = "PAYMENT_FAILED";
            String errorMessage = "Backend payment failed: " + ex.getMessage();

            try {
                JsonNode errorNode = objectMapper.readTree(responseBody);
                if (errorNode.has("error")) {
                    JsonNode err = errorNode.get("error");
                    if (err.has("code")) errorCode = err.get("code").asText();
                    if (err.has("message")) errorMessage = err.get("message").asText();
                }
            } catch (Exception parseEx) {}

            context.logStructured("ERROR", "PAYMENT_FAILED", errorMessage, Map.of("errorCode", errorCode));
            throw new RuntimeException(errorMessage);
        } catch (Exception ex) {
            context.logStructured("ERROR", "API_ERROR", "Backend payment API failed", Map.of("error", ex.getMessage()));
            throw ex;
        }
        throw new RuntimeException("Backend returned empty response");
    }
}
