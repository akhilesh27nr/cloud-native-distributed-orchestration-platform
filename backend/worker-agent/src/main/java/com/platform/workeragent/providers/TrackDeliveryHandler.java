package com.platform.workeragent.providers;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.NotBlank;
import org.springframework.stereotype.Component;
import com.platform.executionspi.ExecutionResult;
import com.platform.executionspi.ExecutionStatus;

import java.util.Map;
import com.platform.workeragent.client.ShopSphereClient;

@Component
public class TrackDeliveryHandler extends BaseValidatingTaskHandler<TrackDeliveryHandler.Input, TrackDeliveryHandler.Output> {
    private final ShopSphereClient shopSphereClient;

    public TrackDeliveryHandler(ShopSphereClient shopSphereClient) {
        super(Input.class, Output.class);
        this.shopSphereClient = shopSphereClient;
    }

    @Override
    public String getTaskType() { return "track_delivery"; }

    public record Input(
        String orderId,
        @NotBlank String trackingId,
        String packageId
    ) {}

    public record Output(
        String orderId,
        String trackingId,
        String packageId,
        String deliveryStatus,
        String estimatedDelivery
    ) {}

    @Override
    protected Output executeBusinessLogic(Input input, TaskExecutionContext context) throws Exception {
        String trackingId = input.trackingId();
        context.reportProgress(20);
        
        Map<String, Object> updateReq = Map.of(
            "executionId", context.getRequest().getExecutionId().toString()
        );
        
        shopSphereClient.registerWaitingExecution(trackingId, updateReq);
        context.logStructured("INFO", "TRACKING_ACTIVE", "Registered execution ID for tracking. Carrier in-transit updates active.", Map.of("trackingId", trackingId));
        context.reportProgress(60);
        Thread.sleep(400);

        context.reportProgress(100);
        return new Output(input.orderId(), trackingId, input.packageId(), "IN_TRANSIT", "Package out for delivery");
    }
}
