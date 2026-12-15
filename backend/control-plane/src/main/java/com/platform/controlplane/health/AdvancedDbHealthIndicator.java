package com.platform.controlplane.health;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

@Component("advancedDbHealthIndicator")
public class AdvancedDbHealthIndicator extends AbstractAdvancedHealthIndicator {

    private final JdbcTemplate jdbcTemplate;

    public AdvancedDbHealthIndicator(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @Override
    protected boolean check() throws Exception {
        jdbcTemplate.execute("SELECT 1");
        return true;
    }
}
