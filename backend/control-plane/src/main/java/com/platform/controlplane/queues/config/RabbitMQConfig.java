package com.platform.controlplane.queues.config;

import org.springframework.amqp.core.*;
import org.springframework.amqp.support.converter.Jackson2JsonMessageConverter;
import org.springframework.amqp.support.converter.MessageConverter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.HashMap;
import java.util.Map;

@Configuration
public class RabbitMQConfig {

    public static final String DISPATCH_EXCHANGE = "exchange.task.dispatch";
    public static final String DLX_EXCHANGE = "exchange.dlx";
    
    public static final String WORKFLOW_EVENT_EXCHANGE = "exchange.event.workflow";
    public static final String COMMERCE_EVENT_EXCHANGE = "exchange.event.commerce";
    public static final String SECURITY_EVENT_EXCHANGE = "exchange.event.security";

    public static final String TASK_DELIVERY_QUEUE = "queue.task.delivery";
    public static final String OUTBOX_QUEUE = "queue.event.outbox";
    public static final String PROCESSING_QUEUE = "queue.event.processing";
    public static final String NOTIFICATION_QUEUE = "queue.event.notification";
    public static final String ANALYTICS_QUEUE = "queue.event.analytics";
    public static final String DLQ_QUEUE = "queue.dlq";

    public static final String DLQ_ROUTING_KEY = "dlq.route";

    @Bean
    public TopicExchange dispatchExchange() { return new TopicExchange(DISPATCH_EXCHANGE, true, false); }
    @Bean
    public TopicExchange workflowEventExchange() { return new TopicExchange(WORKFLOW_EVENT_EXCHANGE, true, false); }
    @Bean
    public TopicExchange commerceEventExchange() { return new TopicExchange(COMMERCE_EVENT_EXCHANGE, true, false); }
    @Bean
    public TopicExchange securityEventExchange() { return new TopicExchange(SECURITY_EVENT_EXCHANGE, true, false); }

    @Bean
    public DirectExchange dlxExchange() { return new DirectExchange(DLX_EXCHANGE, true, false); }

    @Bean
    public Queue deadLetterQueue() { return QueueBuilder.durable(DLQ_QUEUE).build(); }

    @Bean
    public Binding dlqBinding(Queue deadLetterQueue, DirectExchange dlxExchange) {
        return BindingBuilder.bind(deadLetterQueue).to(dlxExchange).with(DLQ_ROUTING_KEY);
    }

    // Helper to configure queues with DLX
    private Queue createQueueWithDlx(String name, boolean singleActiveConsumer) {
        Map<String, Object> args = new HashMap<>();
        args.put("x-dead-letter-exchange", DLX_EXCHANGE);
        args.put("x-dead-letter-routing-key", DLQ_ROUTING_KEY);
        if (singleActiveConsumer) {
            args.put("x-single-active-consumer", true);
        }
        return QueueBuilder.durable(name).withArguments(args).build();
    }

    @Bean
    public org.springframework.amqp.core.Declarables canonicalQueues(TopicExchange dispatchExchange, TopicExchange workflowEventExchange, TopicExchange commerceEventExchange, TopicExchange securityEventExchange) {
        java.util.List<Declarable> declarables = new java.util.ArrayList<>();
        
        // Sharded Task Delivery Queues (4 partitions)
        for (int i = 0; i < 4; i++) {
            Queue taskQueue = createQueueWithDlx(TASK_DELIVERY_QUEUE + "." + i, true);
            declarables.add(taskQueue);
            declarables.add(BindingBuilder.bind(taskQueue).to(dispatchExchange).with("task.#." + i));
        }

        Queue outboxQueue = createQueueWithDlx(OUTBOX_QUEUE, false);
        declarables.add(outboxQueue);

        // Sharded Processing Queues (4 partitions)
        for (int i = 0; i < 4; i++) {
            Queue processingQueue = createQueueWithDlx(PROCESSING_QUEUE + "." + i, true);
            declarables.add(processingQueue);
            declarables.add(BindingBuilder.bind(processingQueue).to(workflowEventExchange).with("event.workflow.#." + i));
        }

        Queue notificationQueue = createQueueWithDlx(NOTIFICATION_QUEUE, false);
        declarables.add(notificationQueue);
        declarables.add(BindingBuilder.bind(notificationQueue).to(workflowEventExchange).with("event.workflow.#"));
        declarables.add(BindingBuilder.bind(notificationQueue).to(commerceEventExchange).with("event.commerce.#"));
        declarables.add(BindingBuilder.bind(notificationQueue).to(securityEventExchange).with("event.security.#"));

        Queue analyticsQueue = createQueueWithDlx(ANALYTICS_QUEUE, false);
        declarables.add(analyticsQueue);
        declarables.add(BindingBuilder.bind(analyticsQueue).to(commerceEventExchange).with("event.commerce.#"));

        return new org.springframework.amqp.core.Declarables(declarables);
    }

    @Bean
    public MessageConverter jsonMessageConverter() {
        return new Jackson2JsonMessageConverter();
    }

    @Bean
    @org.springframework.boot.autoconfigure.condition.ConditionalOnProperty(
            name = "platform.rabbitmq.auto-declare", havingValue = "true", matchIfMissing = true)
    public org.springframework.boot.ApplicationRunner initializeRabbitAdmin(org.springframework.amqp.core.AmqpAdmin amqpAdmin) {
        return args -> {
            amqpAdmin.initialize();
        };
    }
}
