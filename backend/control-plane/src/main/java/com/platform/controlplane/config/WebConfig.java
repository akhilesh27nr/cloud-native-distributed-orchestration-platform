package com.platform.controlplane.config;

import com.platform.controlplane.security.RateLimitInterceptor;
import com.platform.controlplane.service.AuditInterceptor;
import com.platform.controlplane.service.ApiMetricsInterceptor;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class WebConfig implements WebMvcConfigurer {

    private final RateLimitInterceptor rateLimitInterceptor;
    private final AuditInterceptor auditInterceptor;
    private final ApiMetricsInterceptor apiMetricsInterceptor;

    public WebConfig(RateLimitInterceptor rateLimitInterceptor, AuditInterceptor auditInterceptor, ApiMetricsInterceptor apiMetricsInterceptor) {
        this.rateLimitInterceptor = rateLimitInterceptor;
        this.auditInterceptor = auditInterceptor;
        this.apiMetricsInterceptor = apiMetricsInterceptor;
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(rateLimitInterceptor)
                .addPathPatterns("/api/v1/**");
        registry.addInterceptor(auditInterceptor)
                .addPathPatterns("/api/v1/**");
        registry.addInterceptor(apiMetricsInterceptor)
                .addPathPatterns("/api/v1/**");
    }
}
