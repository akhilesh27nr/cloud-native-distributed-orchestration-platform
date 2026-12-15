package com.platform.controlplane.dto;

import java.util.Map;
import java.util.UUID;
import java.time.OffsetDateTime;

public class ApiErrorResponse {
    private int status;
    private String errorCode;
    private String message;
    private Map<String, Object> details;
    private String correlationId;
    private String timestamp;
    private String path;

    public ApiErrorResponse(int status, String errorCode, String message, Map<String, Object> details, String correlationId, String path) {
        this.status = status;
        this.errorCode = errorCode;
        this.message = message;
        this.details = details;
        this.correlationId = correlationId;
        this.timestamp = OffsetDateTime.now().toString();
        this.path = path;
    }

    public int getStatus() { return status; }
    public String getErrorCode() { return errorCode; }
    public String getMessage() { return message; }
    public Map<String, Object> getDetails() { return details; }
    public String getCorrelationId() { return correlationId; }
    public String getTimestamp() { return timestamp; }
    public String getPath() { return path; }
}
