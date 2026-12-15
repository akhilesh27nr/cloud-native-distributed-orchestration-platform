package com.platform.workeragent.providers;

import com.fasterxml.jackson.databind.JsonNode;
import com.platform.executionspi.ExecutionResult;
import com.platform.executionspi.ExecutionStatus;
import jakarta.validation.constraints.NotBlank;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.List;
import com.platform.workeragent.client.ShopSphereClient;
import java.util.ArrayList;

@Component
public class PackProductsHandler extends BaseValidatingTaskHandler<PackProductsHandler.Input, PackProductsHandler.Output> {
    private final ConcurrentHashMap<String, String> packedOrders = new ConcurrentHashMap<>();
    private final ShopSphereClient shopSphereClient;

    public PackProductsHandler(ShopSphereClient shopSphereClient) {
        super(Input.class, Output.class);
        this.shopSphereClient = shopSphereClient;
    }

    @Override
    public String getTaskType() { return "pack_products"; }

    public record Input(
        @NotBlank String orderId,
        String pickingId,
        String packageId,
        JsonNode items
    ) {}

    public record Output(
        @NotBlank String orderId,
        @NotBlank String packageId,
        @NotBlank String packingStatus,
        String itemCount,
        String packedAt
    ) {}

    @Override
    protected Output executeBusinessLogic(Input input, TaskExecutionContext context) throws Exception {
        context.reportProgress(5);

        String orderId = input.orderId();
        String pickingId = input.pickingId();
        JsonNode items = input.items();

        String existingPackageId = context.getRequest().getPackageId();
        if (existingPackageId == null || existingPackageId.isBlank()) {
            existingPackageId = input.packageId() != null ? input.packageId() : "";
        }
        if (!existingPackageId.isBlank()) {
            context.logStructured("INFO", "ALREADY_PACKED", "Order already has packageId", Map.of("packageId", existingPackageId));
            context.reportProgress(100);
            return new Output(orderId, existingPackageId, "ALREADY_PACKED", null, null);
        }

        // Fallback Idempotency (in-memory)
        if (packedOrders.containsKey(orderId)) {
            String pkgId = packedOrders.get(orderId);
            context.logStructured("INFO", "ALREADY_PACKED", "Order already packed (in-memory)", Map.of("packageId", pkgId));
            context.reportProgress(100);
            return new Output(orderId, pkgId, "ALREADY_PACKED", null, null);
        }

        int itemCount = (items != null && items.isArray()) ? items.size() : 0;
        context.logStructured("INFO", "PACKING_STARTED", "Packing items", Map.of("itemCount", itemCount));
        context.reportProgress(20);
        Thread.sleep(800);

        context.logStructured("INFO", "ITEMS_VERIFIED", "Items verified against picking manifest", Map.of("pickingId", pickingId != null ? pickingId : ""));
        context.reportProgress(50);
        Thread.sleep(600);

        // Calculate weight, dimensions, and checklist based on items
        double totalWeight = 0.0;
        boolean isFragile = false;
        boolean isRestricted = false;
        
        List<Map<String, Object>> packageItems = new ArrayList<>();
        List<Map<String, String>> checklists = new ArrayList<>();
        
        if (items != null && items.isArray()) {
            for (int i = 0; i < items.size(); i++) {
                JsonNode itemNode = items.get(i);
                String productId = itemNode.path("productId").asText();
                int qty = itemNode.path("quantity").asInt(1);
                packageItems.add(Map.of(
                    "productId", productId,
                    "quantity", qty
                ));
                
                // Simulate checking product details
                if (productId.contains("FRAGILE")) {
                    isFragile = true;
                    checklists.add(Map.of("checkType", "BUBBLE_WRAP", "notes", "Requires extra bubble wrap"));
                }
                if (productId.contains("RESTRICTED")) {
                    isRestricted = true;
                    checklists.add(Map.of("checkType", "HAZMAT_LABEL", "notes", "Requires hazmat label"));
                }
                
                totalWeight += (1.5 * qty); // Mock 1.5kg per item
            }
        }

        // Standard checklist for all packages
        checklists.add(Map.of("checkType", "INVOICE_INCLUDED", "notes", "Include printed invoice"));
        checklists.add(Map.of("checkType", "SEAL_VERIFICATION", "notes", "Verify tamper evident seal"));

        Map<String, Object> createReq = Map.of(
            "orderId", orderId,
            "items", packageItems,
            "warehouseId", "W-001",
            "weight", totalWeight,
            "dimensions", "30x20x15",
            "fragile", isFragile,
            "restricted", isRestricted,
            "checklists", checklists
        );
        
        String packageId = shopSphereClient.createPackage(createReq);
        if (packageId == null) {
            throw new RuntimeException("Failed to contact ShopSphere API to create package. Circuit breaker may be open.");
        }

        context.logStructured("INFO", "PACKAGE_SEALED", "Package sealed", Map.of("packageId", packageId));
        context.reportProgress(90);
        Thread.sleep(300);

        packedOrders.put(orderId, packageId);
        context.reportProgress(100);

        return new Output(
            orderId,
            packageId,
            "PACKED",
            String.valueOf(itemCount),
            Instant.now().toString()
        );
    }
}
