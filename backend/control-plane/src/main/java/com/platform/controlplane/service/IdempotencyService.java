package com.platform.controlplane.service;

import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import java.util.concurrent.TimeUnit;

@Service
public class IdempotencyService {

    private final StringRedisTemplate redisTemplate;

    public IdempotencyService(StringRedisTemplate redisTemplate) {
        this.redisTemplate = redisTemplate;
    }

    /**
     * Checks if an operation with the given idempotency key has already been executed.
     * If not, marks it as in-progress/completed and returns true.
     *
     * @param idempotencyKey The unique key for the operation.
     * @param tenantId       The tenant ID context.
     * @param ttlSeconds     How long to retain the idempotency record.
     * @return true if the operation is new and can proceed; false if it's a duplicate.
     */
    public boolean acquireIdempotency(String idempotencyKey, String tenantId, long ttlSeconds) {
        if (idempotencyKey == null || idempotencyKey.isEmpty()) {
            return true; // No key provided, allow operation
        }
        
        String key = "idemp:" + tenantId + ":" + idempotencyKey;
        Boolean acquired = redisTemplate.opsForValue().setIfAbsent(key, "LOCKED", ttlSeconds, TimeUnit.SECONDS);
        return acquired != null && acquired;
    }
}
