package com.platform.controlplane.security;

import com.platform.controlplane.domain.TenantMembership;
import com.platform.controlplane.repository.TenantMembershipRepository;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;
import java.util.UUID;

@Component
public class TenantContextFilter extends OncePerRequestFilter {

    public static final UUID DEFAULT_TENANT_ID = UUID.fromString("00000000-0000-0000-0000-000000000001");

    private final TenantMembershipRepository tenantMembershipRepository;

    @Value("${platform.security.enabled:false}")
    private boolean securityEnabled;

    public TenantContextFilter(TenantMembershipRepository tenantMembershipRepository) {
        this.tenantMembershipRepository = tenantMembershipRepository;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain) throws ServletException, IOException {
        String tenantHeader = request.getHeader("X-Tenant-ID");
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();

        if (!securityEnabled) {
            UUID resolvedTenant = DEFAULT_TENANT_ID;
            if (tenantHeader != null && !tenantHeader.isBlank()) {
                try {
                    resolvedTenant = UUID.fromString(tenantHeader);
                } catch (IllegalArgumentException ignored) {
                }
            }
            TenantContext.setTenantId(resolvedTenant);
            try {
                filterChain.doFilter(request, response);
            } finally {
                TenantContext.clear();
            }
            return;
        }

        if (authentication != null && authentication.getPrincipal() instanceof Jwt jwt) {
            String subject = jwt.getSubject();

            if (tenantHeader != null && !tenantHeader.isBlank()) {
                try {
                    UUID requestedTenantId = UUID.fromString(tenantHeader);
                    
                    TenantMembership membership = tenantMembershipRepository
                            .findByTenantIdAndIdentitySubject(requestedTenantId, subject)
                            .orElse(null);

                    if (membership != null && membership.isEnabled()) {
                        TenantContext.setTenantId(requestedTenantId);
                    } else {
                        response.sendError(HttpServletResponse.SC_FORBIDDEN, "Access denied to requested tenant");
                        return;
                    }
                } catch (IllegalArgumentException e) {
                    response.sendError(HttpServletResponse.SC_BAD_REQUEST, "Invalid X-Tenant-ID format");
                    return;
                }
            } else {
                List<TenantMembership> memberships = tenantMembershipRepository.findByIdentitySubject(subject);
                if (!memberships.isEmpty()) {
                    memberships.stream().filter(TenantMembership::isEnabled).findFirst().ifPresent(
                            m -> TenantContext.setTenantId(m.getTenantId())
                    );
                } else {
                    TenantContext.setTenantId(DEFAULT_TENANT_ID);
                }
            }
        } else {
            UUID resolvedTenant = DEFAULT_TENANT_ID;
            if (tenantHeader != null && !tenantHeader.isBlank()) {
                try {
                    resolvedTenant = UUID.fromString(tenantHeader.trim());
                } catch (IllegalArgumentException ex) {
                    response.setStatus(HttpServletResponse.SC_BAD_REQUEST);
                    response.setContentType("application/json");
                    response.getWriter().write("{\"error\":\"Invalid X-Tenant-ID UUID header\"}");
                    return;
                }
            }
            TenantContext.setTenantId(resolvedTenant);
        }

        try {
            filterChain.doFilter(request, response);
        } finally {
            TenantContext.clear();
        }
    }
}
