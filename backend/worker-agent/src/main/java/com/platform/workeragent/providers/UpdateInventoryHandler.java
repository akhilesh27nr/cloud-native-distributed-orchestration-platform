package com.platform.workeragent.providers;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.NotBlank;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class UpdateInventoryHandler extends BaseValidatingTaskHandler<UpdateInventoryHandler.Input, UpdateInventoryHandler.Output> {
    private final Set<String> processedInventory = Collections.newSetFromMap(new ConcurrentHashMap<>());

    public UpdateInventoryHandler() {
        super(Input.class, Output.class);
    }

    @Override
    public String getTaskType() { return "update_inventory"; }

    public record Input(
        @NotBlank String orderId,
        Boolean simulateInventoryFailure,
        JsonNode items
    ) {}

    public record Output(
        @NotBlank String orderId,
        @NotBlank String inventoryStatus,
        String itemCount,
        String reservedAt
    ) {}

    @Override
    protected Output executeBusinessLogic(Input input, TaskExecutionContext context) throws Exception {
        context.reportProgress(5);

        String orderId = input.orderId();
        boolean simulateFailure = input.simulateInventoryFailure() != null ? input.simulateInventoryFailure() : false;
        JsonNode items = input.items();

        String idempotencyKey = "inventory:" + orderId;
        if (processedInventory.contains(idempotencyKey)) {
            context.logStructured("INFO", "ALREADY_RESERVED", "Inventory already reserved (idempotent)", Map.of("orderId", orderId));
            context.reportProgress(100);
            return new Output(orderId, "ALREADY_RESERVED", null, null);
        }

        if (simulateFailure) {
            context.logStructured("ERROR", "INSUFFICIENT_STOCK", "Simulated inventory failure", Map.of("orderId", orderId));
            throw new RuntimeException("Insufficient stock - inventory reservation failed for demo");
        }

        int itemCount = (items != null && items.isArray()) ? items.size() : 0;
        context.logStructured("INFO", "RESERVING_INVENTORY", "Reserving product line(s)", Map.of("orderId", orderId, "itemCount", itemCount));
        context.reportProgress(20);

        if (items != null && items.isArray()) {
            for (int i = 0; i < itemCount; i++) {
                JsonNode item = items.get(i);
                String productId = item.path("productId").asText("UNKNOWN");
                int quantity = item.path("quantity").asInt(0);
                
                if (quantity <= 0) {
                    context.logStructured("ERROR", "INVALID_QUANTITY", "Invalid quantity for product", Map.of("productId", productId, "quantity", quantity));
                    throw new RuntimeException("Invalid quantity for product " + productId);
                }
                
                context.logStructured("INFO", "RESERVING_ITEM", "Reserving unit(s) of product", Map.of("productId", productId, "quantity", quantity));
                Thread.sleep(300);
                context.reportProgress(20 + (int)((70.0 / itemCount) * (i + 1)));
            }
        }

        processedInventory.add(idempotencyKey);
        context.logStructured("INFO", "RESERVATION_COMPLETED", "All items reserved successfully", Map.of("orderId", orderId));
        context.reportProgress(100);

        return new Output(
            orderId,
            "RESERVED",
            String.valueOf(itemCount),
            Instant.now().toString()
        );
    }
}
