package com.platform.controlplane.config;

import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.stereotype.Component;

@Aspect
@Component
public class SlowQueryInterceptor {

    private static final Logger log = LoggerFactory.getLogger(SlowQueryInterceptor.class);
    private static final long SLOW_QUERY_THRESHOLD_MS = 500;

    @Around("execution(* com.platform.controlplane.repository.*.*(..))")
    public Object logSlowQueries(ProceedingJoinPoint joinPoint) throws Throwable {
        long start = System.currentTimeMillis();
        
        Object result = joinPoint.proceed();
        
        long duration = System.currentTimeMillis() - start;
        if (duration > SLOW_QUERY_THRESHOLD_MS) {
            String traceId = MDC.get("traceId");
            log.warn("SLOW_QUERY_ALERT: Execution of {} took {} ms (Threshold: {} ms). TraceId: {}", 
                     joinPoint.getSignature().toShortString(), duration, SLOW_QUERY_THRESHOLD_MS, traceId);
        }
        
        return result;
    }
}
