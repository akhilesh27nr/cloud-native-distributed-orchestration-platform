package com.platform.controlplane.api;

import com.platform.controlplane.domain.WorkflowExecution;

import com.platform.controlplane.repository.WorkflowExecutionRepository;
import com.platform.controlplane.security.TenantContext;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpMethod;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.RestTemplate;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/consistency")
@PreAuthorize("hasRole('PLATFORM_ADMIN')")
public class ConsistencyApiController {

    private final WorkflowExecutionRepository workflowExecutionRepository;
    private final RestTemplate restTemplate;
    
    @Value("${shopsphere.url:http://localhost:3000}")
    private String shopsphereUrl;

    public ConsistencyApiController(WorkflowExecutionRepository workflowExecutionRepository) {
        this.workflowExecutionRepository = workflowExecutionRepository;
        this.restTemplate = new RestTemplate();
    }

    @GetMapping("/check")
    public ResponseEntity<Map<String, Object>> runConsistencyCheck() {
        UUID tenantId = TenantContext.getTenantId();
        String targetTenantId = tenantId != null ? tenantId.toString() : "11111111-1111-1111-1111-111111111111";
        
        List<String> anomalies = new ArrayList<>();
        int checkedOrders = 0;
        
        try {
            // Fetch active orders from ShopSphere
            String url = shopsphereUrl + "/api/v1/orders/active";
            org.springframework.http.HttpHeaders headers = new org.springframework.http.HttpHeaders();
            headers.set("X-Tenant-ID", targetTenantId);
            org.springframework.http.HttpEntity<Void> entity = new org.springframework.http.HttpEntity<>(headers);
            
            ResponseEntity<Map<String, Object>> response = restTemplate.exchange(
                url, HttpMethod.GET, entity, new ParameterizedTypeReference<>() {}
            );
            
            Map<String, Object> body = response.getBody();
            if (body != null && body.containsKey("items")) {
                List<Map<String, Object>> orders = (List<Map<String, Object>>) body.get("items");
                checkedOrders = orders.size();
                
                for (Map<String, Object> order : orders) {
                    String orderId = (String) order.get("orderId");
                    String workflowExecutionIdStr = (String) order.get("workflowExecutionId");
                    String orderStatus = (String) order.get("orderStatus");
                    
                    if (workflowExecutionIdStr != null) {
                        try {
                            UUID execId = UUID.fromString(workflowExecutionIdStr);
                            WorkflowExecution execution = workflowExecutionRepository.findById(execId).orElse(null);
                            
                            if (execution == null) {
                                anomalies.add("Order " + orderId + " references a missing workflow execution: " + execId);
                            } else {
                                if (execution.getStatus() == WorkflowExecution.WorkflowStatus.SUCCEEDED && !"DELIVERED".equals(orderStatus)) {
                                    anomalies.add("Order " + orderId + " is " + orderStatus + " but workflow " + execId + " is SUCCEEDED.");
                                }
                                if (execution.getStatus() == WorkflowExecution.WorkflowStatus.FAILED && !"FAILED".equals(orderStatus) && !"CANCELLED".equals(orderStatus)) {
                                    anomalies.add("Order " + orderId + " is " + orderStatus + " but workflow " + execId + " is FAILED.");
                                }
                            }
                        } catch (IllegalArgumentException e) {
                            anomalies.add("Order " + orderId + " has an invalid workflow execution UUID: " + workflowExecutionIdStr);
                        }
                    }
                }
            }
        } catch (Exception e) {
            anomalies.add("Failed to communicate with ShopSphere for cross-check: " + e.getMessage());
        }
        
        return ResponseEntity.ok(Map.of(
            "status", anomalies.isEmpty() ? "HEALTHY" : "ANOMALIES_DETECTED",
            "checkedOrders", checkedOrders,
            "anomalyCount", anomalies.size(),
            "anomalies", anomalies
        ));
    }
}
