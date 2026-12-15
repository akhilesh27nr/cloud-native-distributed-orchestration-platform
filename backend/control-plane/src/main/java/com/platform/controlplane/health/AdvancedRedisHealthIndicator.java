package com.platform.controlplane.health;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.data.redis.connection.RedisConnection;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.stereotype.Component;

@Component("advancedRedisHealthIndicator")
@ConditionalOnProperty(name = "management.health.redis.enabled", havingValue = "true", matchIfMissing = true)
public class AdvancedRedisHealthIndicator extends AbstractAdvancedHealthIndicator {

    private final RedisConnectionFactory redisConnectionFactory;

    public AdvancedRedisHealthIndicator(RedisConnectionFactory redisConnectionFactory) {
        this.redisConnectionFactory = redisConnectionFactory;
    }

    @Override
    protected boolean check() throws Exception {
        try (RedisConnection connection = redisConnectionFactory.getConnection()) {
            return "PONG".equals(connection.ping());
        }
    }
}
