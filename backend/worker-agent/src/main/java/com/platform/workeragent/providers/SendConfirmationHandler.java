package com.platform.workeragent.providers;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.NotBlank;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.Collections;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class SendConfirmationHandler extends BaseValidatingTaskHandler<SendConfirmationHandler.Input, SendConfirmationHandler.Output> {
    private final Set<String> sentConfirmations = Collections.newSetFromMap(new ConcurrentHashMap<>());

    public SendConfirmationHandler() {
        super(Input.class, Output.class);
    }

    @Override
    public String getTaskType() { return "send_confirmation"; }

    public record Input(
        @NotBlank String orderId,
        String customerEmail,
        @NotBlank String trackingId,
        double totalAmount,
        Boolean simulateEmailFailure
    ) {}

    public record Output(
        @NotBlank String orderId,
        @NotBlank String notificationStatus,
        String messageId,
        String recipient,
        String trackingId,
        String sentAt
    ) {}

    @Override
    protected Output executeBusinessLogic(Input input, TaskExecutionContext context) throws Exception {
        context.reportProgress(10);

        String orderId = input.orderId();
        String customerEmail = input.customerEmail() != null ? input.customerEmail() : "";
        String trackingId = input.trackingId();
        boolean simulateFail = input.simulateEmailFailure() != null ? input.simulateEmailFailure() : false;

        String idemKey = "confirm:" + orderId;
        if (sentConfirmations.contains(idemKey)) {
            context.logStructured("INFO", "ALREADY_SENT", "Confirmation already sent (idempotent)", Map.of("orderId", orderId));
            context.reportProgress(100);
            return new Output(orderId, "ALREADY_SENT", null, null, null, null);
        }

        if (simulateFail) {
            context.logStructured("ERROR", "CONFIRMATION_FAILED", "Simulated confirmation failure", Map.of("orderId", orderId));
            throw new RuntimeException("Simulated confirmation failure - workflow continues (continueOnFailure=true)");
        }

        if (customerEmail.isBlank()) {
            context.logStructured("INFO", "SKIPPED_NO_EMAIL", "No customer email provided - skipping notification", Map.of("orderId", orderId));
            context.reportProgress(100);
            return new Output(orderId, "SKIPPED_NO_EMAIL", null, null, null, null);
        }

        context.logStructured("INFO", "GENERATING_CONFIRMATION", "Generating delivery confirmation", Map.of("orderId", orderId));
        context.reportProgress(40);
        Thread.sleep(600);

        context.logStructured("INFO", "DISPATCHING_EMAIL", "Dispatching confirmation email", Map.of("email", customerEmail));
        context.reportProgress(75);
        Thread.sleep(500);

        String messageId = "CONF-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        sentConfirmations.add(idemKey);
        context.reportProgress(100);

        return new Output(
            orderId,
            "SENT",
            messageId,
            customerEmail,
            trackingId,
            Instant.now().toString()
        );
    }
}
