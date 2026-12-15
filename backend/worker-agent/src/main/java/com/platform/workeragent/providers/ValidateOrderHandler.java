package com.platform.workeragent.providers;

import com.fasterxml.jackson.databind.JsonNode;
import com.platform.executionspi.ExecutionResult;
import com.platform.executionspi.ExecutionStatus;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestTemplate;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpEntity;
import org.springframework.http.MediaType;
import org.springframework.beans.factory.annotation.Value;

import java.time.Instant;
import java.util.HashMap;
import java.util.Map;

@Component
public class ValidateOrderHandler extends BaseValidatingTaskHandler<ValidateOrderHandler.Input, ValidateOrderHandler.Output> {
    @Value("${SHOPSPHERE_API_URL:http://localhost:3001}")
    private String shopSphereApiUrl;

    @Value("${PLATFORM_TENANT_ID:11111111-1111-1111-1111-111111111111}")
    private String tenantId;

    private final RestTemplate restTemplate;

    public ValidateOrderHandler(RestTemplate restTemplate) {
        super(Input.class, Output.class);
        this.restTemplate = restTemplate;
    }

    @Override
    public String getTaskType() { return "validate_order"; }

    public record Input(
        @NotBlank String orderId,
        @Min(0) double totalAmount,
        String currency,
        JsonNode items
    ) {}

    public record Output(
        @NotBlank String orderId,
        @NotBlank String validationStatus,
        @NotBlank String validatedAt
    ) {}

    @Override
    protected Output executeBusinessLogic(Input input, TaskExecutionContext context) throws Exception {
        context.reportProgress(10);

        String endpoint = shopSphereApiUrl + "/internal/v1/validation/" + input.orderId();
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.set("X-Tenant-ID", tenantId);

        HttpEntity<Map<String, Object>> request = new HttpEntity<>(new HashMap<>(), headers);
        
        try {
            JsonNode responseNode = restTemplate.postForObject(endpoint, request, JsonNode.class);
            if (responseNode != null) {
                context.logStructured("INFO", "VALIDATION_PASSED", "Order validated via backend", Map.of("orderId", input.orderId()));
                context.reportProgress(100);

                return new Output(
                    input.orderId(),
                    responseNode.path("validationStatus").asText("PASSED"),
                    Instant.now().toString()
                );
            }
        } catch (org.springframework.web.client.HttpClientErrorException ex) {
            String errMsg = ex.getResponseBodyAsString();
            String parsedError = errMsg;
            try {
                JsonNode errNode = objectMapper.readTree(errMsg);
                if (errNode.has("error")) {
                    parsedError = errNode.get("error").asText();
                }
            } catch (Exception parseEx) {}
            context.logStructured("ERROR", "VALIDATION_REJECTED", "Validation rejected", Map.of("error", parsedError));
            throw new RuntimeException(parsedError);
        } catch (Exception ex) {
            context.logStructured("ERROR", "API_ERROR", "Backend validation API failed", Map.of("error", ex.getMessage()));
            throw ex;
        }
        throw new RuntimeException("Backend returned empty response");
    }
    
    @Override
    public ExecutionResult handle(TaskExecutionContext context) throws Exception {
        try {
            return super.handle(context);
        } catch (Exception e) {
            return new ExecutionResult(1, ExecutionStatus.FAILED, e.getMessage(), "API_ERROR", "BUSINESS_RULE", false, null, null);
        }
    }
}
