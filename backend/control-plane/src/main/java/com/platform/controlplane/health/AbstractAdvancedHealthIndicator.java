package com.platform.controlplane.health;

import org.springframework.boot.actuate.health.Health;
import org.springframework.boot.actuate.health.HealthIndicator;

import java.time.Instant;
import java.util.concurrent.atomic.AtomicReference;

public abstract class AbstractAdvancedHealthIndicator implements HealthIndicator {

    private final AtomicReference<Instant> lastSuccessfulCheck = new AtomicReference<>();
    private final AtomicReference<Instant> lastFailure = new AtomicReference<>();
    private final AtomicReference<Long> lastLatency = new AtomicReference<>();

    @Override
    public Health health() {
        long start = System.currentTimeMillis();
        try {
            boolean isUp = check();
            long latency = System.currentTimeMillis() - start;
            lastLatency.set(latency);

            if (isUp) {
                lastSuccessfulCheck.set(Instant.now());
                return buildHealth(Health.up(), latency);
            } else {
                lastFailure.set(Instant.now());
                return buildHealth(Health.down(), latency);
            }
        } catch (Exception e) {
            long latency = System.currentTimeMillis() - start;
            lastLatency.set(latency);
            lastFailure.set(Instant.now());
            return buildHealth(Health.down().withException(e), latency);
        }
    }

    private Health buildHealth(Health.Builder builder, long latency) {
        if (lastSuccessfulCheck.get() != null) {
            builder.withDetail("lastSuccessfulCheck", lastSuccessfulCheck.get().toString());
        }
        if (lastFailure.get() != null) {
            builder.withDetail("lastFailure", lastFailure.get().toString());
        }
        builder.withDetail("latencyMs", latency);
        return builder.build();
    }

    protected abstract boolean check() throws Exception;
}
