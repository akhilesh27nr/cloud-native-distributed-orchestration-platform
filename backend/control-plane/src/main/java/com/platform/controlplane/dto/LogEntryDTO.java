package com.platform.controlplane.dto;

import java.time.OffsetDateTime;

public class LogEntryDTO {
    private String id;
    private OffsetDateTime timestamp;
    private String level;
    private String service;
    private String message;

    public LogEntryDTO() {}

    public LogEntryDTO(String id, OffsetDateTime timestamp, String level, String service, String message) {
        this.id = id;
        this.timestamp = timestamp;
        this.level = level;
        this.service = service;
        this.message = message;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public OffsetDateTime getTimestamp() { return timestamp; }
    public void setTimestamp(OffsetDateTime timestamp) { this.timestamp = timestamp; }

    public String getLevel() { return level; }
    public void setLevel(String level) { this.level = level; }

    public String getService() { return service; }
    public void setService(String service) { this.service = service; }

    public String getMessage() { return message; }
    public void setMessage(String message) { this.message = message; }
}
