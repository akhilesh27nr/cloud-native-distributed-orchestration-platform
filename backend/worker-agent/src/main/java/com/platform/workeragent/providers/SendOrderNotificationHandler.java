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
public class SendOrderNotificationHandler extends BaseValidatingTaskHandler<SendOrderNotificationHandler.Input, SendOrderNotificationHandler.Output> {
    private final Set<String> sentNotifications = Collections.newSetFromMap(new ConcurrentHashMap<>());

    public SendOrderNotificationHandler() {
        super(Input.class, Output.class);
    }

    @Override
    public String getTaskType() { return "send_order_notification"; }

    public record Input(
        @NotBlank String orderId,
        String customerEmail,
        String customerPhone,
        String template,
        String channel,
        Boolean simulateNotificationFailure
    ) {}

    public record Output(
        @NotBlank String orderId,
        @NotBlank String notificationStatus,
        String messageId,
        String template,
        String channel,
        String recipient,
        String sentAt
    ) {}

    @Override
    protected Output executeBusinessLogic(Input input, TaskExecutionContext context) throws Exception {
        context.reportProgress(10);

        String orderId = input.orderId();
        String customerEmail = input.customerEmail() != null ? input.customerEmail() : "";
        String customerPhone = input.customerPhone() != null ? input.customerPhone() : "";
        String template = input.template() != null ? input.template() : "ORDER_DELIVERED";
        String channel = input.channel() != null ? input.channel() : "EMAIL";
        boolean simulateFail = input.simulateNotificationFailure() != null ? input.simulateNotificationFailure() : false;

        String idemKey = "notify:" + orderId + ":" + template + ":" + channel;
        if (sentNotifications.contains(idemKey)) {
            context.logStructured("INFO", "ALREADY_SENT", "Notification already sent (idempotent)", Map.of("orderId", orderId, "template", template, "channel", channel));
            context.reportProgress(100);
            return new Output(orderId, "ALREADY_SENT", null, null, null, null, null);
        }

        if (simulateFail) {
            context.logStructured("ERROR", "NOTIFICATION_FAILED", "Simulated notification failure", Map.of("orderId", orderId));
            throw new RuntimeException("Simulated notification failure - workflow continues (continueOnFailure=true)");
        }

        boolean isEmail = "EMAIL".equalsIgnoreCase(channel);
        boolean isSms = "SMS".equalsIgnoreCase(channel) || "WHATSAPP".equalsIgnoreCase(channel);

        if (isEmail && customerEmail.isBlank()) {
            context.logStructured("INFO", "SKIPPED_NO_EMAIL", "No customer email provided - skipping notification", Map.of("orderId", orderId, "channel", channel));
            return new Output(orderId, "SKIPPED_NO_EMAIL", null, null, null, null, null);
        }
        if (isSms && customerPhone.isBlank()) {
            context.logStructured("INFO", "SKIPPED_NO_PHONE", "No customer phone provided - skipping notification", Map.of("orderId", orderId, "channel", channel));
            return new Output(orderId, "SKIPPED_NO_PHONE", null, null, null, null, null);
        }

        context.logStructured("INFO", "GENERATING_NOTIFICATION", "Generating notification", Map.of("orderId", orderId, "template", template, "channel", channel));
        context.reportProgress(40);
        Thread.sleep(300);

        String recipient = isEmail ? customerEmail : customerPhone;
        context.logStructured("INFO", "DISPATCHING_NOTIFICATION", "Dispatching notification", Map.of("recipient", recipient, "channel", channel));
        context.reportProgress(75);
        Thread.sleep(200);

        String messageId = "NOTIF-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        sentNotifications.add(idemKey);
        context.reportProgress(100);

        return new Output(
            orderId,
            "SENT",
            messageId,
            template,
            channel,
            recipient,
            Instant.now().toString()
        );
    }
}
