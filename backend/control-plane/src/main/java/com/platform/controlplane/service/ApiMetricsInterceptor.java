package com.platform.controlplane.service;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.atomic.DoubleAdder;

@Component
public class ApiMetricsInterceptor implements HandlerInterceptor {

    private static final String START_TIME_ATTR = "apiStartTime";

    public static class EndpointMetrics {
        public AtomicLong totalRequests = new AtomicLong(0);
        public AtomicLong errorRequests = new AtomicLong(0);
        public DoubleAdder totalLatency = new DoubleAdder();
        public AtomicLong maxLatency = new AtomicLong(0);
        public AtomicLong activeRequests = new AtomicLong(0);

        public void record(long durationMs, boolean error) {
            totalRequests.incrementAndGet();
            if (error) errorRequests.incrementAndGet();
            totalLatency.add(durationMs);
            activeRequests.decrementAndGet();
            
            // simple max tracking (not strict p99, but serves as slowest request)
            long currentMax;
            do {
                currentMax = maxLatency.get();
                if (durationMs <= currentMax) break;
            } while (!maxLatency.compareAndSet(currentMax, durationMs));
        }
    }

    private final Map<String, EndpointMetrics> metricsMap = new ConcurrentHashMap<>();

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        request.setAttribute(START_TIME_ATTR, System.currentTimeMillis());
        String uri = getNormalizedUri(request.getRequestURI());
        if (uri != null) {
            metricsMap.computeIfAbsent(uri, k -> new EndpointMetrics()).activeRequests.incrementAndGet();
        }
        return true;
    }

    @Override
    public void afterCompletion(HttpServletRequest request, HttpServletResponse response, Object handler, Exception ex) {
        Long startTime = (Long) request.getAttribute(START_TIME_ATTR);
        if (startTime != null) {
            long duration = System.currentTimeMillis() - startTime;
            String uri = getNormalizedUri(request.getRequestURI());
            if (uri != null) {
                boolean isError = response.getStatus() >= 400 || ex != null;
                metricsMap.computeIfAbsent(uri, k -> new EndpointMetrics()).record(duration, isError);
            }
        }
    }

    private String getNormalizedUri(String uri) {
        if (uri.startsWith("/actuator") || uri.startsWith("/swagger") || uri.startsWith("/v3/api-docs")) {
            return null; // Don't track internal stuff
        }
        // Normalize UUIDs in paths so we aggregate by endpoint, e.g. /api/v1/workflows/123e4567... -> /api/v1/workflows/{id}
        return uri.replaceAll("[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}", "{id}");
    }

    public Map<String, EndpointMetrics> getMetrics() {
        return metricsMap;
    }
}
