package com.platform.workeragent;

import org.springframework.amqp.core.*;
import org.springframework.amqp.support.converter.Jackson2JsonMessageConverter;
import org.springframework.amqp.support.converter.MessageConverter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Configuration
public class WorkerRabbitConfig {

    public static final String DISPATCH_EXCHANGE = "exchange.task.dispatch";
    public static final String DLX_EXCHANGE = "exchange.dlx";
    public static final String DLQ_QUEUE = "queue.dlq";
    public static final String DLQ_ROUTING_KEY = "dlq.route";
    public static final String TASK_DELIVERY_PREFIX = "queue.task.delivery.";
    public static final int PARTITION_COUNT = 4;

    @Bean
    public Declarables workerTaskQueueTopology() {
        List<Declarable> declarables = new ArrayList<>();

        TopicExchange dispatchExchange = new TopicExchange(DISPATCH_EXCHANGE, true, false);
        DirectExchange dlxExchange = new DirectExchange(DLX_EXCHANGE, true, false);
        Queue dlq = QueueBuilder.durable(DLQ_QUEUE).build();
        Binding dlqBinding = BindingBuilder.bind(dlq).to(dlxExchange).with(DLQ_ROUTING_KEY);

        declarables.add(dispatchExchange);
        declarables.add(dlxExchange);
        declarables.add(dlq);
        declarables.add(dlqBinding);

        for (int i = 0; i < PARTITION_COUNT; i++) {
            Map<String, Object> args = new HashMap<>();
            args.put("x-dead-letter-exchange", DLX_EXCHANGE);
            args.put("x-dead-letter-routing-key", DLQ_ROUTING_KEY);
            args.put("x-single-active-consumer", true);

            Queue shardedQueue = QueueBuilder.durable(TASK_DELIVERY_PREFIX + i)
                    .withArguments(args)
                    .build();
            declarables.add(shardedQueue);
            declarables.add(BindingBuilder.bind(shardedQueue).to(dispatchExchange).with("task.#." + i));
        }

        return new Declarables(declarables);
    }

    @Bean
    public MessageConverter jsonMessageConverter() {
        return new Jackson2JsonMessageConverter();
    }

    @Bean(name = "shardedQueues")
    public String[] shardedQueues() {
        String[] queues = new String[PARTITION_COUNT];
        for (int i = 0; i < PARTITION_COUNT; i++) {
            queues[i] = TASK_DELIVERY_PREFIX + i;
        }
        return queues;
    }
}
