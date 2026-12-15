package com.platform.controlplane.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.data.redis.connection.RedisConnection;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.core.env.Environment;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(name = "platform.startup.fail-fast", havingValue = "true", matchIfMissing = true)
public class StartupValidator implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(StartupValidator.class);
    private final JdbcTemplate jdbcTemplate;
    private final RabbitTemplate rabbitTemplate;
    private final RedisConnectionFactory redisConnectionFactory;
    private final Environment env;

    public StartupValidator(JdbcTemplate jdbcTemplate, RabbitTemplate rabbitTemplate, RedisConnectionFactory redisConnectionFactory, Environment env) {
        this.jdbcTemplate = jdbcTemplate;
        this.rabbitTemplate = rabbitTemplate;
        this.redisConnectionFactory = redisConnectionFactory;
        this.env = env;
    }

    @Override
    public void run(ApplicationArguments args) throws Exception {
        log.info("Validating startup dependencies and configuration...");
        
        String tenantId = env.getProperty("PLATFORM_TENANT_ID", "11111111-1111-1111-1111-111111111111");
        String namespaceId = env.getProperty("PLATFORM_NAMESPACE_ID", "22222222-2222-2222-2222-222222222222");
        log.info("Using PLATFORM_TENANT_ID: {} and PLATFORM_NAMESPACE_ID: {}", tenantId, namespaceId);
        
        try {
            jdbcTemplate.execute("SELECT 1");
            log.info("Database validation passed.");
        } catch (Exception e) {
            log.error("Database dependency prevented startup: {}", e.getMessage());
            System.exit(1);
        }

        try {
            boolean rabbitUp = rabbitTemplate.execute(channel -> channel.isOpen());
            if (!rabbitUp) throw new RuntimeException("RabbitMQ channel not open");
            log.info("RabbitMQ validation passed.");
        } catch (Exception e) {
            log.error("RabbitMQ dependency prevented startup: {}", e.getMessage());
            System.exit(1);
        }

        try (RedisConnection connection = redisConnectionFactory.getConnection()) {
            if (!"PONG".equals(connection.ping())) {
                throw new RuntimeException("Redis PING failed");
            }
            log.info("Redis validation passed.");
        } catch (Exception e) {
            log.error("Redis dependency prevented startup: {}", e.getMessage());
            System.exit(1);
        }
        
        log.info("All startup dependencies validated successfully.");
    }
}
