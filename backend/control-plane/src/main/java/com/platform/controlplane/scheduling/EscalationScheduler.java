package com.platform.controlplane.scheduling;

import com.platform.controlplane.domain.EscalationPolicy;
import com.platform.controlplane.domain.PlatformAlert;
import com.platform.controlplane.repository.EscalationPolicyRepository;
import com.platform.controlplane.repository.PlatformAlertRepository;
import com.platform.controlplane.service.IncidentService;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.OffsetDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;

@Component
public class EscalationScheduler {

    private final PlatformAlertRepository incidentRepository;
    private final EscalationPolicyRepository escalationPolicyRepository;
    private final IncidentService incidentService;

    public EscalationScheduler(PlatformAlertRepository incidentRepository, 
                               EscalationPolicyRepository escalationPolicyRepository,
                               IncidentService incidentService) {
        this.incidentRepository = incidentRepository;
        this.escalationPolicyRepository = escalationPolicyRepository;
        this.incidentService = incidentService;
    }

    @Scheduled(fixedRate = 60000)
    public void escalateUnacknowledgedIncidents() {
        List<PlatformAlert> openIncidents = incidentRepository.findByStatus(PlatformAlert.AlertStatus.OPEN);

        for (PlatformAlert incident : openIncidents) {
            // Check if timeout has passed for the current level
            int currentLevel = incident.getEscalationLevel();
            
            escalationPolicyRepository.findByTenantIdAndLevel(incident.getTenantId(), currentLevel)
                .ifPresent(policy -> {
                    long minutesOpen = ChronoUnit.MINUTES.between(incident.getCreatedAt(), OffsetDateTime.now());
                    
                    if (minutesOpen > policy.getTimeoutMinutes()) {
                        int nextLevel = currentLevel + 1;
                        escalationPolicyRepository.findByTenantIdAndLevel(incident.getTenantId(), nextLevel)
                            .ifPresentOrElse(nextPolicy -> {
                                incidentService.escalateIncident(
                                    incident.getId(), 
                                    nextLevel, 
                                    nextPolicy.getTargetValue(),
                                    "Auto-escalated due to timeout at level " + currentLevel
                                );
                            }, () -> {
                                // No higher level policy, but we can still record a timeline event
                                incidentService.addTimelineEvent(
                                    incident.getId(), 
                                    "ESCALATION_FAILED", 
                                    "No higher escalation policy found above level " + currentLevel, 
                                    "System"
                                );
                            });
                    }
                });
        }
    }
}
