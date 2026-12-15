package com.platform.workeragent.providers;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.NotBlank;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.Map;

@Component
public class ManualPackagingApprovalHandler extends BaseValidatingTaskHandler<ManualPackagingApprovalHandler.Input, ManualPackagingApprovalHandler.Output> {
    public ManualPackagingApprovalHandler() {
        super(Input.class, Output.class);
    }

    @Override
    public String getTaskType() { return "manual_packaging_approval"; }

    public record Input(
        String orderId,
        @NotBlank String packageId,
        double totalAmount
    ) {}

    public record Output(
        String orderId,
        @NotBlank String packageId,
        @NotBlank String approvalStatus,
        String reviewerNote,
        String approvedAt
    ) {}

    @Override
    protected Output executeBusinessLogic(Input input, TaskExecutionContext context) throws Exception {
        context.reportProgress(10);

        String orderId = input.orderId() != null ? input.orderId() : "UNKNOWN";
        String packageId = input.packageId();
        double totalAmount = input.totalAmount();

        context.logStructured("INFO", "REVIEW_INITIATED", "Reviewing package", Map.of("packageId", packageId, "orderId", orderId, "totalAmount", totalAmount));
        context.reportProgress(25);
        Thread.sleep(1500);

        context.logStructured("INFO", "QUALITY_CHECKS", "Quality checklist complete", Map.of(
            "labelsVerified", true,
            "fragileItemsCushioned", true,
            "weightMatchesManifest", true
        ));
        context.reportProgress(70);
        Thread.sleep(800);

        context.logStructured("INFO", "PACKAGE_APPROVED", "Package approved by reviewer", Map.of("packageId", packageId));
        context.reportProgress(100);

        return new Output(
            orderId,
            packageId,
            "MANUALLY_APPROVED",
            "All quality checks passed",
            Instant.now().toString()
        );
    }
}
