package com.platform.controlplane.domain;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "execution_state_history")
public class ExecutionStateHistory {

    @Id
    private UUID id;

    @Column(name = "execution_type", nullable = false, length = 50)
    private String executionType;

    @Column(name = "execution_id", nullable = false)
    private UUID executionId;

    @Column(name = "previous_status", length = 50)
    private String previousStatus;

    @Column(name = "new_status", nullable = false, length = 50)
    private String newStatus;

    @Column(name = "actor_type", length = 50)
    private String actorType;

    @Column(name = "actor_identifier")
    private String actorIdentifier;

    @Column(name = "reason_code", length = 100)
    private String reasonCode;

    @Column(name = "details", columnDefinition = "TEXT")
    private String details;

    @Column(name = "correlation_id")
    private String correlationId;

    @Column(name = "event_timestamp", nullable = false)
    private OffsetDateTime eventTimestamp = OffsetDateTime.now();

    public ExecutionStateHistory() {
        this.id = UUID.randomUUID();
    }

    public ExecutionStateHistory(String executionType, UUID executionId, String previousStatus, String newStatus, 
                                 String actorType, String actorIdentifier, String reasonCode, String details, String correlationId) {
        this();
        this.executionType = executionType;
        this.executionId = executionId;
        this.previousStatus = previousStatus;
        this.newStatus = newStatus;
        this.actorType = actorType;
        this.actorIdentifier = actorIdentifier;
        this.reasonCode = reasonCode;
        this.details = details;
        this.correlationId = correlationId;
    }

    // Getters and Setters
    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
    }

    public String getExecutionType() {
        return executionType;
    }

    public void setExecutionType(String executionType) {
        this.executionType = executionType;
    }

    public UUID getExecutionId() {
        return executionId;
    }

    public void setExecutionId(UUID executionId) {
        this.executionId = executionId;
    }

    public String getPreviousStatus() {
        return previousStatus;
    }

    public void setPreviousStatus(String previousStatus) {
        this.previousStatus = previousStatus;
    }

    public String getNewStatus() {
        return newStatus;
    }

    public void setNewStatus(String newStatus) {
        this.newStatus = newStatus;
    }

    public String getActorType() {
        return actorType;
    }

    public void setActorType(String actorType) {
        this.actorType = actorType;
    }

    public String getActorIdentifier() {
        return actorIdentifier;
    }

    public void setActorIdentifier(String actorIdentifier) {
        this.actorIdentifier = actorIdentifier;
    }

    public String getReasonCode() {
        return reasonCode;
    }

    public void setReasonCode(String reasonCode) {
        this.reasonCode = reasonCode;
    }

    public String getDetails() {
        return details;
    }

    public void setDetails(String details) {
        this.details = details;
    }

    public String getCorrelationId() {
        return correlationId;
    }

    public void setCorrelationId(String correlationId) {
        this.correlationId = correlationId;
    }

    public OffsetDateTime getEventTimestamp() {
        return eventTimestamp;
    }

    public void setEventTimestamp(OffsetDateTime eventTimestamp) {
        this.eventTimestamp = eventTimestamp;
    }
}
