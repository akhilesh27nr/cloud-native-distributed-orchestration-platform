package com.platform.executionspi;

import java.util.List;
import java.util.Map;
import java.util.UUID;

public class TaskExecutionRequest {
    private UUID executionId;
    private String taskKey;
    private int versionNumber;
    private String handlerKey;
    private String inputPayload;
    private List<String> commandTemplate;
    private int timeoutSeconds;
    private int attemptNumber;
    private Map<String, String> requiredCapabilities;
    private String businessReferenceId;
    private String businessReferenceType;
    private String customerId;
    private String sessionId;
    private String orderId;
    private String packageId;
    private String shippingLabelId;
    private String trackingId;
    private String sourceApplication;

    public TaskExecutionRequest() {}

    public TaskExecutionRequest(UUID executionId, String taskKey, int versionNumber, String handlerKey, 
                                String inputPayload, List<String> commandTemplate, int timeoutSeconds,
                                Map<String, String> requiredCapabilities) {
        this.executionId = executionId;
        this.taskKey = taskKey;
        this.versionNumber = versionNumber;
        this.handlerKey = handlerKey;
        this.inputPayload = inputPayload;
        this.commandTemplate = commandTemplate;
        this.timeoutSeconds = timeoutSeconds;
        this.requiredCapabilities = requiredCapabilities;
    }

    public UUID getExecutionId() {
        return executionId;
    }

    public void setExecutionId(UUID executionId) {
        this.executionId = executionId;
    }

    public String getTaskKey() {
        return taskKey;
    }

    public void setTaskKey(String taskKey) {
        this.taskKey = taskKey;
    }

    public int getVersionNumber() {
        return versionNumber;
    }

    public void setVersionNumber(int versionNumber) {
        this.versionNumber = versionNumber;
    }

    public String getHandlerKey() {
        return handlerKey;
    }

    public void setHandlerKey(String handlerKey) {
        this.handlerKey = handlerKey;
    }

    public String getInputPayload() {
        return inputPayload;
    }

    public void setInputPayload(String inputPayload) {
        this.inputPayload = inputPayload;
    }

    public List<String> getCommandTemplate() {
        return commandTemplate;
    }

    public void setCommandTemplate(List<String> commandTemplate) {
        this.commandTemplate = commandTemplate;
    }

    public int getTimeoutSeconds() {
        return timeoutSeconds;
    }

    public void setTimeoutSeconds(int timeoutSeconds) {
        this.timeoutSeconds = timeoutSeconds;
    }

    public Map<String, String> getRequiredCapabilities() {
        return requiredCapabilities;
    }

    public void setRequiredCapabilities(Map<String, String> requiredCapabilities) {
        this.requiredCapabilities = requiredCapabilities;
    }

    public int getAttemptNumber() {
        return attemptNumber;
    }

    public void setAttemptNumber(int attemptNumber) {
        this.attemptNumber = attemptNumber;
    }
    
    public String getBusinessReferenceId() { return businessReferenceId; }
    public void setBusinessReferenceId(String businessReferenceId) { this.businessReferenceId = businessReferenceId; }
    public String getBusinessReferenceType() { return businessReferenceType; }
    public void setBusinessReferenceType(String businessReferenceType) { this.businessReferenceType = businessReferenceType; }
    public String getCustomerId() { return customerId; }
    public void setCustomerId(String customerId) { this.customerId = customerId; }
    public String getSessionId() { return sessionId; }
    public void setSessionId(String sessionId) { this.sessionId = sessionId; }
    public String getOrderId() { return orderId; }
    public void setOrderId(String orderId) { this.orderId = orderId; }
    public String getPackageId() { return packageId; }
    public void setPackageId(String packageId) { this.packageId = packageId; }
    
    public String getShippingLabelId() { return shippingLabelId; }
    public void setShippingLabelId(String shippingLabelId) { this.shippingLabelId = shippingLabelId; }

    public String getTrackingId() { return trackingId; }
    public void setTrackingId(String trackingId) { this.trackingId = trackingId; }
    public String getSourceApplication() { return sourceApplication; }
    public void setSourceApplication(String sourceApplication) { this.sourceApplication = sourceApplication; }
}
