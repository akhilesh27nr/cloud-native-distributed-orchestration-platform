package com.platform.workeragent.providers;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.platform.executionspi.ExecutionResult;
import com.platform.executionspi.ExecutionStatus;
import com.platform.executionspi.TaskExecutionRequest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.Mockito;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.client.RestTemplate;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ValidateOrderHandlerTest {

    private ValidateOrderHandler handler;
    private ObjectMapper objectMapper;

    @Mock
    private RestTemplate restTemplate;

    @BeforeEach
    void setUp() {
        handler = new ValidateOrderHandler(restTemplate);
        objectMapper = new ObjectMapper();
        ReflectionTestUtils.setField(handler, "restTemplate", restTemplate);
        ReflectionTestUtils.setField(handler, "shopSphereApiUrl", "http://localhost:3001");
        ReflectionTestUtils.setField(handler, "tenantId", "test-tenant");
    }

    @Test
    void testValidInput() throws Exception {
        Map<String, Object> input = Map.of(
                "orderId", "ORD-123",
                "totalAmount", 100.0,
                "currency", "USD",
                "customerEmail", "test@example.com"
        );

        TaskExecutionRequest request = new TaskExecutionRequest();
        request.setInputPayload(objectMapper.writeValueAsString(input));
        
        TaskExecutionContext context = new TaskExecutionContext(request, (l, t) -> {}, p -> {});
        
        // Mock successful validation response
        JsonNode mockResponse = objectMapper.readTree("{\"validationStatus\":\"PASSED\"}");
        when(restTemplate.postForObject(eq("http://localhost:3001/internal/v1/validation/ORD-123"), any(), eq(JsonNode.class)))
                .thenReturn(mockResponse);

        ExecutionResult result = handler.handle(context);
        
        System.out.println("FAILURE MESSAGE: " + result.getFailureMessage());
        
        assertEquals(ExecutionStatus.SUCCEEDED, result.getStatus());
        assertNotNull(result.getResultData());
        assertEquals("ORD-123", result.getResultData().get("orderId"));
        assertEquals("PASSED", result.getResultData().get("validationStatus"));
    }

    @Test
    void testInvalidInput_MissingOrderId() throws Exception {
        Map<String, Object> input = Map.of(
                "totalAmount", 100.0,
                "currency", "USD",
                "customerEmail", "test@example.com"
        );

        TaskExecutionRequest request = new TaskExecutionRequest();
        request.setInputPayload(objectMapper.writeValueAsString(input));
        
        TaskExecutionContext context = new TaskExecutionContext(request, (l, t) -> {}, p -> {});
        
        ExecutionResult result = handler.handle(context);
        
        assertEquals(ExecutionStatus.FAILED, result.getStatus());
        assertTrue(result.getFailureMessage().contains("orderId"));
    }
}
