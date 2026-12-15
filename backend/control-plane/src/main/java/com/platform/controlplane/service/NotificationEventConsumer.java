package com.platform.controlplane.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;

import java.util.Optional;

@Component
public class NotificationEventConsumer {

    private static final Logger log = LoggerFactory.getLogger(NotificationEventConsumer.class);
    private final NotificationService notificationService;
    private final ObjectMapper objectMapper;

    public NotificationEventConsumer(NotificationService notificationService, ObjectMapper objectMapper) {
        this.notificationService = notificationService;
        this.objectMapper = objectMapper;
    }

    @RabbitListener(queues = "queue.event.notification")
    public void receiveMessage(Message message) {
        try {
            String routingKey = message.getMessageProperties().getReceivedRoutingKey();
            JsonNode payload = objectMapper.readTree(message.getBody());
            
            // Extract common event metadata
            String eventId = payload.path("eventId").asText(null);
            String eventType = payload.path("eventType").asText("UNKNOWN");
            String tenantId = payload.path("tenantId").asText("system");
            
            log.debug("NotificationEventConsumer received event: {} (Routing: {})", eventType, routingKey);

            // Rule Evaluation
            if (eventType.equals("WORKFLOW_FAILED")) {
                // Operator Notification
                String wfExecId = payload.path("workflowExecutionId").asText("unknown");
                String title = "Workflow Failed: " + payload.path("workflowId").asText("unknown");
                String msg = "Execution " + wfExecId + " failed. Reason: " + payload.path("reason").asText("unknown");
                // "system" user indicates it's an operator alert, or we can broadcast it
                notificationService.processNotification(
                        "system", tenantId, "WORKFLOW_FAILED", title, msg, "CRITICAL", eventId, "WORKFLOW_EXECUTION", wfExecId);
            } 
            else if (eventType.equals("WORKER_OFFLINE") || eventType.equals("WORKER_FAILURE")) {
                // Infrastructure Alert
                String workerId = payload.path("workerId").asText("unknown");
                String title = "Worker Offline: " + workerId;
                String msg = "Worker " + workerId + " has disconnected or failed.";
                notificationService.processNotification(
                        "system", tenantId, "WORKER_OFFLINE", title, msg, "CRITICAL", eventId, "WORKER", workerId);
            }
            else if (eventType.equals("PACKAGE_AWAITING_APPROVAL")) {
                String packageId = payload.path("packageId").asText("unknown");
                String title = "Package Awaiting Approval";
                String msg = "Package " + packageId + " requires manual operator approval.";
                notificationService.processNotification(
                        "system", tenantId, "PACKAGE_AWAITING_APPROVAL", title, msg, "WARNING", eventId, "PACKAGE", packageId);
            }
            else if (eventType.startsWith("SECURITY_")) {
                String title = "Security Alert: " + eventType;
                String msg = "Security incident detected. " + payload.toString();
                notificationService.processNotification(
                        "system", tenantId, eventType, title, msg, "CRITICAL", eventId, "SECURITY", eventId);
            }
            else if (routingKey.startsWith("event.commerce.")) {
                // Customer Order Notifications
                // Extract customer details from event
                String customerId = payload.path("customerId").asText(null);
                if (customerId == null && payload.has("order")) {
                    customerId = payload.path("order").path("customerId").asText(null);
                }
                
                if (customerId != null) {
                    String orderId = payload.path("orderId").asText(null);
                    if (orderId == null && payload.has("order")) {
                        orderId = payload.path("order").path("orderId").asText("unknown");
                    }
                    
                    if (eventType.equals("ORDER_CREATED")) {
                        notificationService.processNotification(
                            customerId, tenantId, eventType, "Order Created", "Your order " + orderId + " has been created.", "INFO", eventId, "ORDER", orderId);
                    }
                    else if (eventType.equals("PAYMENT_CONFIRMED")) {
                        notificationService.processNotification(
                            customerId, tenantId, eventType, "Payment Confirmed", "Payment for order " + orderId + " was successful.", "INFO", eventId, "ORDER", orderId);
                    }
                    else if (eventType.equals("ORDER_PROCESSING")) {
                        notificationService.processNotification(
                            customerId, tenantId, eventType, "Order Processing", "Your order " + orderId + " is being processed.", "INFO", eventId, "ORDER", orderId);
                    }
                    else if (eventType.equals("PACKED")) {
                        notificationService.processNotification(
                            customerId, tenantId, eventType, "Order Packed", "Your order " + orderId + " has been packed.", "INFO", eventId, "ORDER", orderId);
                    }
                    else if (eventType.equals("DISPATCHED")) {
                        notificationService.processNotification(
                            customerId, tenantId, eventType, "Order Dispatched", "Your order " + orderId + " has been dispatched.", "INFO", eventId, "ORDER", orderId);
                    }
                    else if (eventType.equals("OUT_FOR_DELIVERY")) {
                        notificationService.processNotification(
                            customerId, tenantId, eventType, "Out For Delivery", "Your order " + orderId + " is out for delivery.", "INFO", eventId, "ORDER", orderId);
                    }
                    else if (eventType.equals("DELIVERED")) {
                        notificationService.processNotification(
                            customerId, tenantId, eventType, "Order Delivered", "Your order " + orderId + " has been delivered successfully.", "INFO", eventId, "ORDER", orderId);
                    }
                }
            }
            
        } catch (Exception e) {
            log.error("Error processing notification event: {}", e.getMessage());
            throw new RuntimeException("Failed to process event. Routing to DLQ.", e);
        }
    }
}
