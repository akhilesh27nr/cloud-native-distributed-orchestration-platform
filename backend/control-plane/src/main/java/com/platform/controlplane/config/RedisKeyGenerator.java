package com.platform.controlplane.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.util.UUID;

@Component
public class RedisKeyGenerator {

    @Value("${platform.environment:local}")
    private String environment;

    @Value("${platform.cell:cell-01}")
    private String cell;

    public String generateKey(String purpose, UUID tenantId, String identifier) {
        return String.format("orchestration:%s:%s:%s:%s:%s", 
                environment, cell, purpose, tenantId != null ? tenantId.toString() : "global", identifier);
    }
}
