package com.platform.controlplane.security;

import com.platform.controlplane.domain.TenantQuota;
import com.platform.controlplane.repository.TenantQuotaRepository;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

import java.util.UUID;

@Component
public class RateLimitInterceptor implements HandlerInterceptor {

    private static final Logger log = LoggerFactory.getLogger(RateLimitInterceptor.class);

    private final RateLimiter rateLimiter;
    private final TenantQuotaRepository tenantQuotaRepository;

    public RateLimitInterceptor(RateLimiter rateLimiter, TenantQuotaRepository tenantQuotaRepository) {
        this.rateLimiter = rateLimiter;
        this.tenantQuotaRepository = tenantQuotaRepository;
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) throws Exception {
        UUID tenantId = TenantContext.getTenantId();
        if (tenantId == null) {
            return true;
        }

        String action = getActionFromRequest(request);
        TenantQuota quota = tenantQuotaRepository.findById(tenantId)
                .orElseGet(() -> new TenantQuota(tenantId));

        int capacity;
        int refillPerSecond;
        if ("submit".equals(action)) {
            capacity = Math.max(1, quota.getSubmissionBurst());
            refillPerSecond = Math.max(1, quota.getSubmissionsPerMinute() / 60);
        } else {
            refillPerSecond = Math.max(1, quota.getRequestsPerSecond());
            capacity = Math.max(1, refillPerSecond * 2);
        }

        try {
            boolean allowed = rateLimiter.tryConsume(tenantId, action, capacity, refillPerSecond);
            if (!allowed) {
                response.setStatus(429);
                response.setHeader("Retry-After", "1");
                response.setContentType("application/json");
                response.getWriter().write("{\"error\":\"Rate limit exceeded for tenant\"}");
                return false;
            }
        } catch (Exception e) {
            log.warn("Rate limiter check failed open due to error: {}", e.getMessage());
        }
        return true;
    }
    
    private String getActionFromRequest(HttpServletRequest request) {
        if (request.getMethod().equalsIgnoreCase("POST") && request.getRequestURI().endsWith("/executions")) {
            return "submit";
        }
        return "api";
    }
}
