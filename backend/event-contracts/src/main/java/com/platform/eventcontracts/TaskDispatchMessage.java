package com.platform.eventcontracts;

import java.io.Serializable;
import java.util.UUID;

public class TaskDispatchMessage implements Serializable {
    private static final long serialVersionUID = 1L;

    private UUID executionId;
    private UUID tenantId;
    private String taskKey;
    private int versionNumber;
    private int attemptNumber;
    private String queueKey;

    public TaskDispatchMessage() {}

    public TaskDispatchMessage(UUID executionId, UUID tenantId, String taskKey, int versionNumber, int attemptNumber, String queueKey) {
        this.executionId = executionId;
        this.tenantId = tenantId;
        this.taskKey = taskKey;
        this.versionNumber = versionNumber;
        this.attemptNumber = attemptNumber;
        this.queueKey = queueKey;
    }

    public UUID getExecutionId() {
        return executionId;
    }

    public void setExecutionId(UUID executionId) {
        this.executionId = executionId;
    }

    public UUID getTenantId() {
        return tenantId;
    }

    public void setTenantId(UUID tenantId) {
        this.tenantId = tenantId;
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

    public int getAttemptNumber() {
        return attemptNumber;
    }

    public void setAttemptNumber(int attemptNumber) {
        this.attemptNumber = attemptNumber;
    }

    public String getQueueKey() {
        return queueKey;
    }

    public void setQueueKey(String queueKey) {
        this.queueKey = queueKey;
    }
}
