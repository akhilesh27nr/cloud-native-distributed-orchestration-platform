package com.platform.controlplane.service;

import com.platform.controlplane.domain.IncidentTimelineEvent;
import com.platform.controlplane.domain.PlatformAlert;
import com.platform.controlplane.repository.IncidentTimelineEventRepository;
import com.platform.controlplane.repository.PlatformAlertRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
public class IncidentService {

    private final PlatformAlertRepository incidentRepository;
    private final IncidentTimelineEventRepository timelineEventRepository;

    public IncidentService(PlatformAlertRepository incidentRepository, 
                           IncidentTimelineEventRepository timelineEventRepository) {
        this.incidentRepository = incidentRepository;
        this.timelineEventRepository = timelineEventRepository;
    }

    public List<PlatformAlert> getActiveIncidents(String tenantId) {
        return incidentRepository.findByTenantIdAndStatus(tenantId, PlatformAlert.AlertStatus.OPEN);
    }

    public Optional<PlatformAlert> getIncident(UUID id) {
        return incidentRepository.findById(id);
    }

    public List<IncidentTimelineEvent> getIncidentTimeline(UUID incidentId) {
        return timelineEventRepository.findByIncidentIdOrderByTimestampAsc(incidentId);
    }

    @Transactional
    public PlatformAlert createIncident(String tenantId, UUID namespaceId, PlatformAlert.AlertSeverity severity, 
                                        PlatformAlert.AlertSource source, String title, String description, 
                                        String relatedResourceId, String traceId, String correlationId, String errorDetails) {
        PlatformAlert incident = new PlatformAlert(tenantId, namespaceId, severity, source, title, description, relatedResourceId, "Investigate immediately");
        incident.setTraceId(traceId);
        incident.setCorrelationId(correlationId);
        incident.setErrorDetails(errorDetails);
        incident = incidentRepository.save(incident);

        addTimelineEvent(incident.getId(), "INCIDENT_CREATED", "Incident automatically detected: " + title, "System");

        return incident;
    }

    @Transactional
    public PlatformAlert acknowledgeIncident(UUID incidentId, String operatorId) {
        PlatformAlert incident = incidentRepository.findById(incidentId).orElseThrow();
        incident.setStatus(PlatformAlert.AlertStatus.ACKNOWLEDGED);
        incident.setAssignedTo(operatorId);
        incident = incidentRepository.save(incident);

        addTimelineEvent(incidentId, "INCIDENT_ACKNOWLEDGED", "Incident acknowledged by " + operatorId, operatorId);
        return incident;
    }

    @Transactional
    public PlatformAlert resolveIncident(UUID incidentId, String operatorId, String resolutionNotes) {
        PlatformAlert incident = incidentRepository.findById(incidentId).orElseThrow();
        incident.setStatus(PlatformAlert.AlertStatus.RESOLVED);
        incident = incidentRepository.save(incident);

        addTimelineEvent(incidentId, "INCIDENT_RESOLVED", "Incident resolved. Notes: " + resolutionNotes, operatorId);
        return incident;
    }

    @Transactional
    public PlatformAlert escalateIncident(UUID incidentId, int newLevel, String assignTo, String reason) {
        PlatformAlert incident = incidentRepository.findById(incidentId).orElseThrow();
        incident.setEscalationLevel(newLevel);
        if (assignTo != null) {
            incident.setAssignedTo(assignTo);
        }
        incident = incidentRepository.save(incident);

        addTimelineEvent(incidentId, "INCIDENT_ESCALATED", "Incident escalated to level " + newLevel + ". Reason: " + reason, "System");
        return incident;
    }

    public void addTimelineEvent(UUID incidentId, String eventType, String message, String createdBy) {
        IncidentTimelineEvent event = new IncidentTimelineEvent(incidentId, eventType, message, createdBy);
        timelineEventRepository.save(event);
    }
}
