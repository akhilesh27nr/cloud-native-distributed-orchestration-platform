package com.platform.controlplane.security;

import com.platform.controlplane.config.RedisKeyGenerator;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.Collections;
import java.util.UUID;

import org.springframework.data.redis.core.StringRedisTemplate;

@Component
public class RateLimiter {

    private final StringRedisTemplate redisTemplate;
    private final RedisKeyGenerator keyGenerator;
    private final DefaultRedisScript<Long> script;

    public RateLimiter(StringRedisTemplate redisTemplate, RedisKeyGenerator keyGenerator) {
        this.redisTemplate = redisTemplate;
        this.keyGenerator = keyGenerator;
        
        String lua = "local key = KEYS[1]\n" +
                     "local capacity = tonumber(ARGV[1])\n" +
                     "local refillRate = tonumber(ARGV[2])\n" +
                     "local now = tonumber(ARGV[3])\n" +
                     "local requested = tonumber(ARGV[4])\n" +
                     "local bucket = redis.call('HMGET', key, 'tokens', 'last_refill')\n" +
                     "local tokens = tonumber(bucket[1])\n" +
                     "local lastRefill = tonumber(bucket[2])\n" +
                     "if tokens == nil then\n" +
                     "    tokens = capacity\n" +
                     "    lastRefill = now\n" +
                     "end\n" +
                     "local timePassed = math.max(0, now - lastRefill)\n" +
                     "local newTokens = math.floor(timePassed * refillRate)\n" +
                     "if newTokens > 0 then\n" +
                     "    tokens = math.min(capacity, tokens + newTokens)\n" +
                     "    lastRefill = now\n" +
                     "end\n" +
                     "if tokens >= requested then\n" +
                     "    tokens = tokens - requested\n" +
                     "    redis.call('HMSET', key, 'tokens', tokens, 'last_refill', lastRefill)\n" +
                     "    redis.call('EXPIRE', key, 60)\n" +
                     "    return 1\n" +
                     "else\n" +
                     "    redis.call('HMSET', key, 'tokens', tokens, 'last_refill', lastRefill)\n" +
                     "    redis.call('EXPIRE', key, 60)\n" +
                     "    return 0\n" +
                     "end";
        
        script = new DefaultRedisScript<>(lua, Long.class);
    }

    public boolean tryConsume(UUID tenantId, String action, int capacity, int refillRatePerSecond) {
        try {
            String key = keyGenerator.generateKey("ratelimit", tenantId, action);
            long now = Instant.now().getEpochSecond();
            
            Long result = redisTemplate.execute(
                    script,
                    Collections.singletonList(key),
                    String.valueOf(capacity),
                    String.valueOf(refillRatePerSecond),
                    String.valueOf(now),
                    "1"
            );
            
            return result != null && result == 1L;
        } catch (Exception e) {
            e.printStackTrace();
            // Failure Policy: Fail closed or throttle when quota cannot be verified safely
            // In a strict hyperscale environment, failing closed prevents cascading overload.
            return false; 
        }
    }
}
