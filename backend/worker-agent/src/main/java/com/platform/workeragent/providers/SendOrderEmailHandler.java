package com.platform.workeragent.providers;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.NotBlank;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.Collections;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class SendOrderEmailHandler extends BaseValidatingTaskHandler<SendOrderEmailHandler.Input, SendOrderEmailHandler.Output> {
    private final Set<String> sentEmails = Collections.newSetFromMap(new ConcurrentHashMap<>());

    public SendOrderEmailHandler() {
        super(Input.class, Output.class);
    }

    @Override
    public String getTaskType() { return "send_order_email"; }

    public record Input(
        @NotBlank String orderId,
        @NotBlank String customerEmail,
        double totalAmount,
        Boolean simulateEmailFailure
    ) {}

    public record Output(
        @NotBlank String orderId,
        @NotBlank String notificationStatus,
        String messageId,
        String recipient,
        String sentAt
    ) {}

    @Override
    protected Output executeBusinessLogic(Input input, TaskExecutionContext context) throws Exception {
        context.reportProgress(10);

        String orderId = input.orderId();
        String customerEmail = input.customerEmail();
        double totalAmount = input.totalAmount();
        boolean simulateFailure = input.simulateEmailFailure() != null ? input.simulateEmailFailure() : false;

        String idempotencyKey = "email:" + orderId;
        if (sentEmails.contains(idempotencyKey)) {
            context.logStructured("INFO", "ALREADY_SENT", "Confirmation already sent (idempotent)", Map.of("orderId", orderId));
            context.reportProgress(100);
            return new Output(orderId, "ALREADY_SENT", "EMAIL-DUPLICATE", null, null);
        }

        if (simulateFailure) {
            context.logStructured("ERROR", "EMAIL_FAILURE", "Simulated email delivery failure", Map.of("orderId", orderId));
            throw new RuntimeException("Simulated email delivery failure for demo");
        }

        context.logStructured("INFO", "GENERATING_CONFIRMATION", "Generating confirmation", Map.of("orderId", orderId, "totalAmount", totalAmount));
        context.reportProgress(40);
        Thread.sleep(800);

        context.logStructured("INFO", "DISPATCHING_EMAIL", "Dispatching email", Map.of("email", customerEmail));
        context.reportProgress(80);
        Thread.sleep(500);

        String messageId = "EMAIL-" + java.util.UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        sentEmails.add(idempotencyKey);

        context.logStructured("INFO", "EMAIL_DELIVERED", "Confirmation email delivered successfully", Map.of("messageId", messageId));
        context.reportProgress(100);

        return new Output(
            orderId,
            "SENT",
            messageId,
            customerEmail,
            Instant.now().toString()
        );
    }
}
