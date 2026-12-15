package com.platform.controlplane.scheduling;

import com.platform.controlplane.domain.AlertRule;
import com.platform.controlplane.domain.PlatformAlert;
import com.platform.controlplane.repository.AlertRuleRepository;
import com.platform.controlplane.service.IncidentService;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.UUID;

@Component
public class AlertRuleEvaluator {

    private final AlertRuleRepository alertRuleRepository;
    private final IncidentService incidentService;

    public AlertRuleEvaluator(AlertRuleRepository alertRuleRepository, IncidentService incidentService) {
        this.alertRuleRepository = alertRuleRepository;
        this.incidentService = incidentService;
    }

    @Scheduled(fixedRate = 60000)
    public void evaluateRules() {
        List<AlertRule> rules = alertRuleRepository.findByEnabledTrue();

        for (AlertRule rule : rules) {
            // Mocking the metric retrieval for the purpose of the demo
            // In a real system, we'd query metrics from Prometheus or Postgres
            double currentMetricValue = fetchCurrentMetric(rule.getMetricType());

            if (currentMetricValue > rule.getThreshold()) {
                // Threshold breached! Open an incident if not already open
                
                String description = String.format("Alert rule '%s' triggered. Metric '%s' value %.2f exceeded threshold %.2f", 
                                                    rule.getName(), rule.getMetricType(), currentMetricValue, rule.getThreshold());
                                                    
                incidentService.createIncident(
                        rule.getTenantId(), 
                        null, 
                        PlatformAlert.AlertSeverity.valueOf(rule.getSeverity().toUpperCase()), 
                        PlatformAlert.AlertSource.SYSTEM, 
                        "Alert Triggered: " + rule.getName(), 
                        description, 
                        "RuleID: " + rule.getId(), 
                        null, 
                        null, 
                        "Threshold breached"
                );
            }
        }
    }

    private double fetchCurrentMetric(String metricType) {
        // Fallback or demo metrics. The UI features will rely on actual failures or we can simulate some.
        // E.g., for QUEUE_DEPTH, we could check the database.
        return 0.0; // By default, don't trigger. The user will trigger it manually or we'll add logic if required.
    }
}
