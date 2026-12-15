package com.platform.controlplane.service;

import com.platform.controlplane.domain.AuditEvent;
import com.platform.controlplane.repository.AuditEventRepository;
import com.platform.controlplane.security.TenantContext;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

import java.util.UUID;

@Component
public class AuditInterceptor implements HandlerInterceptor {

    @Autowired
    private AuditEventRepository auditEventRepository;

    @Override
    public void afterCompletion(HttpServletRequest request, HttpServletResponse response, Object handler, Exception ex) {
        String uri = request.getRequestURI();
        // Skip actuator and public endpoints for audit
        if (uri.startsWith("/actuator") || uri.startsWith("/swagger") || uri.startsWith("/v3/api-docs")) {
            return;
        }
        
        // Audit modifying actions, specific important reads, or security violations
        String method = request.getMethod();
        boolean isModification = method.equals("POST") || method.equals("PUT") || method.equals("PATCH") || method.equals("DELETE");
        boolean isSecurityViolation = response.getStatus() == 401 || response.getStatus() == 403;
        
        if (!isModification && !isSecurityViolation && !uri.contains("/login") && !uri.contains("/logout")) {
            return; 
        }

        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String actor = (auth != null && auth.getName() != null) ? auth.getName() : "anonymous";
        
        String ipAddress = request.getHeader("X-Forwarded-For");
        if (ipAddress == null || ipAddress.isEmpty()) {
            ipAddress = request.getRemoteAddr();
        }
        
        String correlationId = request.getHeader("X-Correlation-ID");

        String outcome = (response.getStatus() >= 200 && response.getStatus() < 400) ? "SUCCESS" : 
                         (isSecurityViolation ? "UNAUTHORIZED" : "FAILURE");
        
        // Basic mapping of URI to Action
        String action = method + " " + uri;
        String entityType = "API_RESOURCE";
        
        if (uri.contains("/workflows")) {
            entityType = "WORKFLOW";
            if (method.equals("POST")) action = "Workflow Created/Started";
            if (method.equals("DELETE")) action = "Workflow Cancelled";
        } else if (uri.contains("/tasks")) {
            entityType = "TASK";
        } else if (uri.contains("/workers")) {
            entityType = "WORKER";
            if (method.equals("POST")) action = "Worker Registered";
            if (method.equals("DELETE")) action = "Worker Removed";
        } else if (uri.contains("/config")) {
            entityType = "CONFIGURATION";
            if (isModification) action = "Settings Changed";
        }

        UUID tenantId = TenantContext.getTenantId();
        
        AuditEvent audit = new AuditEvent(
            null, // namespaceId, would need to parse from request if required
            actor,
            action,
            entityType,
            null, // entityId, would need to extract from path
            outcome,
            "HTTP " + response.getStatus(),
            correlationId,
            ipAddress
        );
        
        if (tenantId != null) {
            audit.setTenantId(tenantId);
        }

        auditEventRepository.save(audit);
    }
}
