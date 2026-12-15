package com.platform.workeragent.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.amqp.rabbit.core.RabbitTemplate;

@Component
public class StartupValidator implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(StartupValidator.class);
    private final JdbcTemplate jdbcTemplate;
    private final RabbitTemplate rabbitTemplate;

    public StartupValidator(JdbcTemplate jdbcTemplate, RabbitTemplate rabbitTemplate) {
        this.jdbcTemplate = jdbcTemplate;
        this.rabbitTemplate = rabbitTemplate;
    }

    @Override
    public void run(ApplicationArguments args) throws Exception {
        log.info("Validating startup dependencies for Worker Agent...");
        try {
            jdbcTemplate.execute("SELECT 1");
            log.info("Database (H2) validation passed.");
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

        log.info("All startup dependencies validated successfully.");
    }
}
