package com.platform.workeragent.providers;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.platform.executionspi.ExecutionResult;
import com.platform.executionspi.ExecutionStatus;
import jakarta.validation.constraints.NotBlank;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.Map;

@Component
public class AutomaticPackagingApprovalHandler extends BaseValidatingTaskHandler<AutomaticPackagingApprovalHandler.Input, AutomaticPackagingApprovalHandler.Output> {
    public AutomaticPackagingApprovalHandler() {
        super(Input.class, Output.class);
    }

    @Override
    public String getTaskType() { return "automatic_packaging_approval"; }

    public record Input(
        String orderId,
        @NotBlank String packageId,
        double totalAmount,
        Boolean hasRestrictedItems,
        Boolean hasFragileItems
    ) {}

    public record Output(
        String orderId,
        @NotBlank String packageId,
        @NotBlank String approvalStatus,
        String reasonCode,
        String approvedAt
    ) {}

    @Override
    protected Output executeBusinessLogic(Input input, TaskExecutionContext context) throws Exception {
        context.reportProgress(20);

        String orderId = input.orderId() != null ? input.orderId() : "UNKNOWN";
        String packageId = input.packageId();
        double totalAmount = input.totalAmount();
        boolean hasRestrictedItems = input.hasRestrictedItems() != null ? input.hasRestrictedItems() : false;
        boolean hasFragileItems = input.hasFragileItems() != null ? input.hasFragileItems() : false;

        context.logStructured("INFO", "EVALUATING", "Evaluating package for auto approval", Map.of("packageId", packageId, "totalAmount", totalAmount));
        Thread.sleep(400);
        context.reportProgress(60);

        boolean autoApproved = totalAmount <= 50000 && !hasRestrictedItems && !hasFragileItems;

        if (autoApproved) {
            context.logStructured("INFO", "AUTO_APPROVED", "Package auto-approved", Map.of("packageId", packageId));
            context.reportProgress(100);
            return new Output(
                orderId,
                packageId,
                "AUTO_APPROVED",
                null,
                Instant.now().toString()
            );
        } else {
            context.logStructured("INFO", "MANUAL_REVIEW_REQUIRED", "Package requires manual review", Map.of("packageId", packageId));
            context.reportProgress(100);
            throw new RuntimeException("MANUAL_REVIEW_REQUIRED");
        }
    }

    @Override
    public ExecutionResult handle(TaskExecutionContext context) throws Exception {
        try {
            return super.handle(context);
        } catch (Exception e) {
            if ("MANUAL_REVIEW_REQUIRED".equals(e.getMessage())) {
                String payload = context.getRequest().getInputPayload();
                JsonNode input = payload != null ? objectMapper.readTree(payload) : objectMapper.createObjectNode();
                String orderId       = input.path("orderId").asText("UNKNOWN");
                String packageId     = input.path("packageId").asText("");
                boolean hasRestrictedItems = input.path("hasRestrictedItems").asBoolean(false);
                boolean hasFragileItems = input.path("hasFragileItems").asBoolean(false);

                return new ExecutionResult(0, ExecutionStatus.WAITING_FOR_EVENT, "Manual Review Required", null, null, false,
                    Map.of(
                        "orderId", orderId,
                        "packageId", packageId,
                        "approvalStatus", "MANUAL_REVIEW_REQUIRED",
                        "reasonCode", hasRestrictedItems ? "RESTRICTED_ITEMS" : hasFragileItems ? "FRAGILE_ITEMS" : "HIGH_VALUE",
                        "approvedAt", Instant.now().toString()
                    ), null);
            }
            throw e;
        }
    }
}
