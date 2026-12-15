package com.platform.controlplane.service;

import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import java.util.concurrent.TimeUnit;

@Service
public class DistributedLockService {

    private final StringRedisTemplate redisTemplate;

    public DistributedLockService(StringRedisTemplate redisTemplate) {
        this.redisTemplate = redisTemplate;
    }

    /**
     * Acquires a distributed lock.
     *
     * @param lockKey    The lock identifier.
     * @param ownerId    The owner holding the lock.
     * @param ttlSeconds The time-to-live for the lock.
     * @return true if lock acquired successfully.
     */
    public boolean acquireLock(String lockKey, String ownerId, long ttlSeconds) {
        Boolean acquired = redisTemplate.opsForValue().setIfAbsent("lock:" + lockKey, ownerId, ttlSeconds, TimeUnit.SECONDS);
        return acquired != null && acquired;
    }

    /**
     * Releases a distributed lock if held by the owner.
     *
     * @param lockKey The lock identifier.
     * @param ownerId The owner holding the lock.
     */
    public void releaseLock(String lockKey, String ownerId) {
        String currentOwner = redisTemplate.opsForValue().get("lock:" + lockKey);
        if (ownerId.equals(currentOwner)) {
            redisTemplate.delete("lock:" + lockKey);
        }
    }
}
