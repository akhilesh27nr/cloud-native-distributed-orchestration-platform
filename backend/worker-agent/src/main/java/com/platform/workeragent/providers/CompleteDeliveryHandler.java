package com.platform.workeragent.providers;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.NotBlank;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import com.platform.workeragent.client.ShopSphereClient;

@Component
public class CompleteDeliveryHandler extends BaseValidatingTaskHandler<CompleteDeliveryHandler.Input, CompleteDeliveryHandler.Output> {
    private final ConcurrentHashMap<String, String> completedDeliveries = new ConcurrentHashMap<>();
    private final ShopSphereClient shopSphereClient;

    public CompleteDeliveryHandler(ShopSphereClient shopSphereClient) {
        super(Input.class, Output.class);
        this.shopSphereClient = shopSphereClient;
    }

    @Override
    public String getTaskType() { return "complete_delivery"; }

    public record Input(
        @NotBlank String orderId,
        @NotBlank String trackingId,
        String packageId
    ) {}

    public record Output(
        @NotBlank String orderId,
        String packageId,
        String trackingId,
        @NotBlank String deliveryStatus,
        String deliveryProof,
        String deliveredAt
    ) {}

    @Override
    protected Output executeBusinessLogic(Input input, TaskExecutionContext context) throws Exception {
        context.reportProgress(10);

        String orderId = input.orderId();
        String trackingId = input.trackingId();
        String packageId = input.packageId() != null && !input.packageId().isBlank() ? input.packageId() : "PKG-DEFAULT";

        // Idempotency
        if (completedDeliveries.containsKey(orderId)) {
            context.logStructured("INFO", "ALREADY_COMPLETED", "Delivery already completed", Map.of("orderId", orderId));
            context.reportProgress(100);
            return new Output(orderId, null, null, "ALREADY_COMPLETED", null, null);
        }

        context.logStructured("INFO", "DELIVERY_COMPLETING", "Recording delivery completion", Map.of("trackingId", trackingId));
        context.reportProgress(40);
        Thread.sleep(500);

        context.logStructured("INFO", "DELIVERY_PROOF", "Delivery proof captured", Map.of("packageId", packageId));
        context.reportProgress(80);
        Thread.sleep(300);

        java.util.Map<String, Object> statusReq = new java.util.HashMap<>();
        statusReq.put("version", 1);
        statusReq.put("status", "DELIVERED");
        
        boolean updated = shopSphereClient.updateOrderStatus(orderId, statusReq);
        if (updated) {
            context.logStructured("INFO", "ORDER_UPDATED", "Updated order status to DELIVERED", Map.of("orderId", orderId));
        } else {
            throw new RuntimeException("Failed to contact ShopSphere API to update order status. Circuit breaker may be open.");
        }

        String deliveryProof = "PROOF-" + System.currentTimeMillis();
        completedDeliveries.put(orderId, deliveryProof);
        context.reportProgress(100);

        return new Output(
            orderId,
            packageId,
            trackingId,
            "DELIVERED",
            deliveryProof,
            Instant.now().toString()
        );
    }
}
