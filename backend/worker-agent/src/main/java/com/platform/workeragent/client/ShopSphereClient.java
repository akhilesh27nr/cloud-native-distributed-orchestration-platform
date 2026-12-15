package com.platform.workeragent.client;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.web.client.RestTemplateBuilder;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestTemplate;

import java.time.Duration;
import java.util.Map;
import io.github.resilience4j.circuitbreaker.annotation.CircuitBreaker;
import io.github.resilience4j.retry.annotation.Retry;

@Component
public class ShopSphereClient {
    private static final Logger log = LoggerFactory.getLogger(ShopSphereClient.class);
    private final RestTemplate restTemplate;

    public ShopSphereClient(String baseUrl, String tenantId, RestTemplateBuilder builder) {
        this(baseUrl, tenantId, "worker-internal.secretkey", builder);
    }

    @Autowired
    public ShopSphereClient(@Value("${shopsphere.api.url:http://localhost:3001}") String baseUrl,
                            @Value("${PLATFORM_TENANT_ID:11111111-1111-1111-1111-111111111111}") String tenantId,
                            @Value("${WORKER_API_KEY:worker-internal.secretkey}") String workerApiKey,
                            RestTemplateBuilder builder) {
        this.restTemplate = builder
                .rootUri(baseUrl)
                .setConnectTimeout(Duration.ofSeconds(5))
                .setReadTimeout(Duration.ofSeconds(10))
                .additionalInterceptors((request, body, execution) -> {
                    if (!request.getHeaders().containsKey("X-Tenant-ID") && tenantId != null && !tenantId.isBlank()) {
                        request.getHeaders().add("X-Tenant-ID", tenantId);
                    }
                    if (!request.getHeaders().containsKey("Authorization") && workerApiKey != null && !workerApiKey.isBlank()) {
                        request.getHeaders().add("Authorization", "ApiKey " + workerApiKey);
                    }
                    return execution.execute(request, body);
                })
                .build();
    }

    @CircuitBreaker(name = "shopsphere", fallbackMethod = "createPackageFallback")
    @Retry(name = "shopsphere")
    public String createPackage(Map<String, Object> request) {
        ResponseEntity<Map> response = restTemplate.postForEntity("/internal/v1/packages", request, Map.class);
        if (response.getBody() != null && response.getBody().containsKey("packageId")) {
            return (String) response.getBody().get("packageId");
        }
        return null;
    }
    
    public String createPackageFallback(Map<String, Object> request, Throwable t) {
        log.error("Circuit breaker fallback for createPackage. Reason: {}", t.getMessage());
        return null; // Return null so the task handler fails and retries via platform
    }

    @CircuitBreaker(name = "shopsphere", fallbackMethod = "updatePackageStatusFallback")
    @Retry(name = "shopsphere")
    public boolean updatePackageStatus(String packageId, String status) {
        ResponseEntity<Map> response = restTemplate.postForEntity(
                "/internal/v1/packages/" + packageId + "/status",
                Map.of("status", status),
                Map.class);
        return response.getStatusCode().is2xxSuccessful();
    }
    
    public boolean updatePackageStatusFallback(String packageId, String status, Throwable t) {
        log.error("Circuit breaker fallback for updatePackageStatus. Reason: {}", t.getMessage());
        return false;
    }
    
    @CircuitBreaker(name = "shopsphere", fallbackMethod = "createDeliveryFallback")
    @Retry(name = "shopsphere")
    public String createDelivery(Map<String, Object> request) {
        ResponseEntity<Map> response = restTemplate.postForEntity("/internal/v1/deliveries", request, Map.class);
        if (response.getBody() != null && response.getBody().containsKey("trackingId")) {
            return (String) response.getBody().get("trackingId");
        }
        return null;
    }

    public String createDeliveryFallback(Map<String, Object> request, Throwable t) {
        log.error("Circuit breaker fallback for createDelivery. Reason: {}", t.getMessage());
        return null;
    }

    @CircuitBreaker(name = "shopsphere", fallbackMethod = "updateDeliveryLocationFallback")
    @Retry(name = "shopsphere")
    public boolean updateDeliveryLocation(String trackingId, Map<String, Object> request) {
        ResponseEntity<Map> response = restTemplate.postForEntity("/internal/v1/deliveries/" + trackingId + "/update", request, Map.class);
        return response.getStatusCode().is2xxSuccessful();
    }

    public boolean updateDeliveryLocationFallback(String trackingId, Map<String, Object> request, Throwable t) {
        log.error("Circuit breaker fallback for updateDeliveryLocation. Reason: {}", t.getMessage());
        return false;
    }

    @CircuitBreaker(name = "shopsphere", fallbackMethod = "registerWaitingExecutionFallback")
    @Retry(name = "shopsphere")
    public boolean registerWaitingExecution(String trackingId, Map<String, Object> request) {
        ResponseEntity<Map> response = restTemplate.postForEntity("/api/v1/deliveries/" + trackingId + "/wait", request, Map.class);
        return response.getStatusCode().is2xxSuccessful();
    }

    public boolean registerWaitingExecutionFallback(String trackingId, Map<String, Object> request, Throwable t) {
        log.error("Circuit breaker fallback for registerWaitingExecution. Reason: {}", t.getMessage());
        return false;
    }

    @CircuitBreaker(name = "shopsphere", fallbackMethod = "updateOrderStatusFallback")
    @Retry(name = "shopsphere")
    public boolean updateOrderStatus(String orderId, Map<String, Object> request) {
        ResponseEntity<Map> response = restTemplate.postForEntity("/api/v1/orders/" + orderId + "/status", request, Map.class);
        return response.getStatusCode().is2xxSuccessful();
    }

    public boolean updateOrderStatusFallback(String orderId, Map<String, Object> request, Throwable t) {
        log.error("Circuit breaker fallback for updateOrderStatus. Reason: {}", t.getMessage());
        return false;
    }
}
