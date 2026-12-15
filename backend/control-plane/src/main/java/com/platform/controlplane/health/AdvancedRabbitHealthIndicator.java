package com.platform.controlplane.health;

import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

@Component("advancedRabbitHealthIndicator")
@ConditionalOnProperty(name = "management.health.rabbit.enabled", havingValue = "true", matchIfMissing = true)
public class AdvancedRabbitHealthIndicator extends AbstractAdvancedHealthIndicator {

    private final RabbitTemplate rabbitTemplate;

    public AdvancedRabbitHealthIndicator(RabbitTemplate rabbitTemplate) {
        this.rabbitTemplate = rabbitTemplate;
    }

    @Override
    protected boolean check() throws Exception {
        return rabbitTemplate.execute(channel -> {
            return channel.isOpen();
        });
    }
}
