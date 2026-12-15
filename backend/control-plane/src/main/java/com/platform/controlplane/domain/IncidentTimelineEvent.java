package com.platform.controlplane.domain;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "incident_timeline_events")
public class IncidentTimelineEvent {

    @Id
    private UUID id = UUID.randomUUID();

    @Column(name = "incident_id", nullable = false)
    private UUID incidentId;

    @Column(name = "event_type", nullable = false)
    private String eventType;

    @Column(columnDefinition = "TEXT", nullable = false)
    private String message;

    @Column(name = "created_by")
    private String createdBy;

    @Column(nullable = false, updatable = false)
    private OffsetDateTime timestamp = OffsetDateTime.now();

    protected IncidentTimelineEvent() {}

    public IncidentTimelineEvent(UUID incidentId, String eventType, String message, String createdBy) {
        this.incidentId = incidentId;
        this.eventType = eventType;
        this.message = message;
        this.createdBy = createdBy;
    }

    public UUID getId() { return id; }
    public UUID getIncidentId() { return incidentId; }
    public String getEventType() { return eventType; }
    public String getMessage() { return message; }
    public String getCreatedBy() { return createdBy; }
    public OffsetDateTime getTimestamp() { return timestamp; }
}
