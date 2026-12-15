package com.platform.workeragent.providers;

import com.fasterxml.jackson.databind.JsonNode;
import com.platform.executionspi.ExecutionResult;
import com.platform.executionspi.ExecutionStatus;
import jakarta.validation.constraints.NotBlank;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestTemplate;

import java.time.Instant;
import java.util.Map;

@Component
public class ApprovalDecisionHandler extends BaseValidatingTaskHandler<ApprovalDecisionHandler.Input, ApprovalDecisionHandler.Output> {
    private static final String MANUAL_REVIEW_MARKER = "MANUAL_REVIEW_REQUIRED";

    @Value("${SHOPSPHERE_API_URL:http://localhost:3001}")
    private String shopSphereApiUrl;

    private final RestTemplate restTemplate;

    public ApprovalDecisionHandler(RestTemplate restTemplate) {
        super(Input.class, Output.class);
        this.restTemplate = restTemplate;
    }

    @Override
    public String getTaskType() { return "approval_decision"; }

    public record Input(
        String orderId,
        @NotBlank String packageId,
        double totalAmount
    ) {}

    public record Output(
        String orderId,
        @NotBlank String packageId,
        @NotBlank String approvalDecision,
        String decisionReason,
        String evaluatedAt
    ) {}

    @Override
    protected Output executeBusinessLogic(Input input, TaskExecutionContext context) throws Exception {
        context.reportProgress(10);

        String orderId = input.orderId() != null ? input.orderId() : "";
        String packageId = input.packageId();
        double totalAmount = input.totalAmount();

        context.logStructured("INFO", "FETCHING_PACKAGE", "Fetching package details", Map.of("packageId", packageId));

        String endpoint = shopSphereApiUrl + "/api/v1/packages/" + packageId;
        JsonNode pkg;
        try {
            pkg = restTemplate.getForObject(endpoint, JsonNode.class);
            if (pkg == null) {
                pkg = objectMapper.createObjectNode();
            }
        } catch (Exception ex) {
            context.logStructured("WARN", "API_ERROR", "Failed to fetch package details", Map.of("error", ex.getMessage()));
            pkg = objectMapper.createObjectNode();
        }

        double weight = pkg.hasNonNull("weightGrams")
                ? pkg.path("weightGrams").asDouble(0) / 1000.0
                : pkg.path("weight").asDouble(0);
        boolean fragile = pkg.path("fragile").asBoolean(false);
        boolean restricted = pkg.path("restricted").asBoolean(false);

        context.logStructured("INFO", "EVALUATING_RULES", "Evaluating rules", Map.of("weight", weight, "fragile", fragile, "restricted", restricted, "totalAmount", totalAmount));
        context.reportProgress(50);
        Thread.sleep(500);

        String decision = "AUTO_APPROVED";
        String reason = "All checks passed";

        if (restricted) {
            decision = MANUAL_REVIEW_MARKER;
            reason = "Restricted items require manual compliance check";
        } else if (fragile && weight > 10.0) {
            decision = MANUAL_REVIEW_MARKER;
            reason = "Heavy fragile packages require manual review";
        } else if (totalAmount > 50000) {
            decision = MANUAL_REVIEW_MARKER;
            reason = "High value order (>50000)";
        }

        context.logStructured("INFO", "DECISION_MADE", "Decision: " + decision, Map.of("reason", reason));
        context.reportProgress(100);

        if (!"AUTO_APPROVED".equals(decision)) {
            throw new ManualReviewRequiredException(orderId, packageId, reason);
        }

        return new Output(
            orderId,
            packageId,
            decision,
            reason,
            Instant.now().toString()
        );
    }

    @Override
    public ExecutionResult handle(TaskExecutionContext context) throws Exception {
        try {
            return super.handle(context);
        } catch (ManualReviewRequiredException ex) {
            return new ExecutionResult(
                    0,
                    ExecutionStatus.WAITING_FOR_EVENT,
                    "Manual Review Required: " + ex.getReason(),
                    null,
                    null,
                    false,
                    Map.of(
                            "orderId", ex.getOrderId(),
                            "packageId", ex.getPackageId(),
                            "approvalDecision", MANUAL_REVIEW_MARKER,
                            "decisionReason", ex.getReason(),
                            "evaluatedAt", Instant.now().toString()
                    ),
                    null
            );
        }
    }

    private static final class ManualReviewRequiredException extends RuntimeException {
        private final String orderId;
        private final String packageId;
        private final String reason;

        private ManualReviewRequiredException(String orderId, String packageId, String reason) {
            super(reason);
            this.orderId = orderId;
            this.packageId = packageId;
            this.reason = reason;
        }

        private String getOrderId() { return orderId; }
        private String getPackageId() { return packageId; }
        private String getReason() { return reason; }
    }
}
