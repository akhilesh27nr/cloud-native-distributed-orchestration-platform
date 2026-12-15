package com.platform.controlplane.security;

import com.platform.controlplane.domain.PlatformAlert;
import com.platform.controlplane.repository.PlatformAlertRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.event.EventListener;
import org.springframework.security.authorization.event.AuthorizationDeniedEvent;
import org.springframework.security.authentication.event.AbstractAuthenticationFailureEvent;
import org.springframework.stereotype.Component;

import java.util.UUID;

@Component
public class SecurityEventListener {

    @Autowired
    private PlatformAlertRepository alertRepository;

    @EventListener
    public void onAuthorizationFailure(AuthorizationDeniedEvent<?> event) {
        String resource = event.getSource().toString();
        String user = (event.getAuthentication() != null && event.getAuthentication().get() != null) 
            ? event.getAuthentication().get().getName() 
            : "anonymous";
            
        PlatformAlert alert = new PlatformAlert(
            TenantContext.getTenantId() != null ? TenantContext.getTenantId().toString() : "system",
            null,
            PlatformAlert.AlertSeverity.HIGH,
            PlatformAlert.AlertSource.SECURITY,
            "Authorization Denied",
            "User " + user + " attempted to access protected resource without required permissions.",
            resource,
            "Review RBAC configurations or audit user roles."
        );
        
        try {
            alertRepository.save(alert);
        } catch (Exception e) {
            // Log fallback if DB unavailable
            System.err.println("Failed to save security alert: " + e.getMessage());
        }
    }

    @EventListener
    public void onAuthenticationFailure(AbstractAuthenticationFailureEvent event) {
        String user = event.getAuthentication().getName();
        
        PlatformAlert alert = new PlatformAlert(
            "system",
            null,
            PlatformAlert.AlertSeverity.MEDIUM,
            PlatformAlert.AlertSource.SECURITY,
            "Authentication Failure",
            "Failed login attempt for user: " + user + ". Reason: " + event.getException().getMessage(),
            user,
            "Monitor for potential brute-force attacks."
        );
        
        try {
            alertRepository.save(alert);
        } catch (Exception e) {
            System.err.println("Failed to save security alert: " + e.getMessage());
        }
    }
}
