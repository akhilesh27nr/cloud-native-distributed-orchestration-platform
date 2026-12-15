package com.platform.controlplane.config;

import jakarta.servlet.Filter;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.ServletRequest;
import jakarta.servlet.ServletResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.MDC;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.util.UUID;

@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class CorrelationIdFilter implements Filter {

    private static final String CORRELATION_ID_HEADER_NAME = "X-Correlation-ID";
    private static final String TRACE_ID_HEADER_NAME = "X-Trace-ID";
    private static final String CORRELATION_ID_LOG_VAR_NAME = "correlationId";
    private static final String TRACE_ID_LOG_VAR_NAME = "traceId";

    @Override
    public void doFilter(ServletRequest request, ServletResponse response, FilterChain chain)
            throws IOException, ServletException {
        
        if (request instanceof HttpServletRequest) {
            HttpServletRequest httpServletRequest = (HttpServletRequest) request;
            String correlationId = httpServletRequest.getHeader(CORRELATION_ID_HEADER_NAME);
            String traceId = httpServletRequest.getHeader(TRACE_ID_HEADER_NAME);
            
            if (correlationId == null || correlationId.trim().isEmpty() || !correlationId.matches("^[a-zA-Z0-9-]{1,64}$")) {
                correlationId = UUID.randomUUID().toString();
            }
            if (traceId == null || traceId.trim().isEmpty() || !traceId.matches("^[a-zA-Z0-9-]{1,64}$")) {
                traceId = UUID.randomUUID().toString();
            }
            
            MDC.put(CORRELATION_ID_LOG_VAR_NAME, correlationId);
            MDC.put(TRACE_ID_LOG_VAR_NAME, traceId);
            
            if (response instanceof HttpServletResponse) {
                ((HttpServletResponse) response).setHeader(CORRELATION_ID_HEADER_NAME, correlationId);
                ((HttpServletResponse) response).setHeader(TRACE_ID_HEADER_NAME, traceId);
            }
        }

        try {
            chain.doFilter(request, response);
        } finally {
            MDC.remove(CORRELATION_ID_LOG_VAR_NAME);
            MDC.remove(TRACE_ID_LOG_VAR_NAME);
        }
    }
}
