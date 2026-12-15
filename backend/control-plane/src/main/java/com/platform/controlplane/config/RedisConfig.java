package com.platform.controlplane.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.cache.CacheManager;
import org.springframework.data.redis.cache.RedisCacheConfiguration;
import org.springframework.data.redis.cache.RedisCacheManager;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.data.redis.serializer.GenericJackson2JsonRedisSerializer;
import org.springframework.data.redis.serializer.RedisSerializationContext;
import org.springframework.data.redis.serializer.StringRedisSerializer;
import java.time.Duration;

@Configuration
public class RedisConfig {

    @Bean
    public RedisTemplate<String, Object> redisTemplate(RedisConnectionFactory connectionFactory) {
        RedisTemplate<String, Object> template = new RedisTemplate<>();
        template.setConnectionFactory(connectionFactory);
        
        // Use explicit string keys and JSON payloads as per guidelines
        template.setKeySerializer(new StringRedisSerializer());
        template.setValueSerializer(new GenericJackson2JsonRedisSerializer());
        template.setHashKeySerializer(new StringRedisSerializer());
        template.setHashValueSerializer(new GenericJackson2JsonRedisSerializer());
        
        template.afterPropertiesSet();
        return template;
    }

    @Bean
    public CacheManager cacheManager(RedisConnectionFactory connectionFactory) {
        RedisCacheConfiguration defaultCacheConfig = RedisCacheConfiguration.defaultCacheConfig()
                .entryTtl(Duration.ofMinutes(10))
                .disableCachingNullValues()
                .serializeKeysWith(RedisSerializationContext.SerializationPair.fromSerializer(new StringRedisSerializer()))
                .serializeValuesWith(RedisSerializationContext.SerializationPair.fromSerializer(new GenericJackson2JsonRedisSerializer()));

        return RedisCacheManager.builder(connectionFactory)
                .cacheDefaults(defaultCacheConfig)
                .withCacheConfiguration("platform-metadata", 
                        defaultCacheConfig.entryTtl(Duration.ofMinutes(30)))
                .build();
    }

    @Bean("tenantAwareKeyGenerator")
    public org.springframework.cache.interceptor.KeyGenerator keyGenerator() {
        return (target, method, params) -> {
            StringBuilder key = new StringBuilder();
            // In a real app we'd fetch tenantId from SecurityContextHolder here
            // e.g., String tenantId = SecurityContextHolder.getContext().getAuthentication().getPrincipal().getTenantId();
            // For now, if the first param is a string resembling tenantId, we append it.
            // But generally we rely on explicit @Cacheable(key="#tenantId + '-' + #id")
            for (Object param : params) {
                key.append(param.toString()).append(":");
            }
            return key.toString();
        };
    }

    @Bean
    public org.springframework.data.redis.listener.RedisMessageListenerContainer redisMessageListenerContainer(
            RedisConnectionFactory connectionFactory,
            org.springframework.data.redis.listener.adapter.MessageListenerAdapter listenerAdapter,
            @Value("${platform.redis.pubsub.auto-startup:true}") boolean autoStartup) {
        org.springframework.data.redis.listener.RedisMessageListenerContainer container =
                new org.springframework.data.redis.listener.RedisMessageListenerContainer() {
                    @Override
                    public boolean isAutoStartup() {
                        return autoStartup && super.isAutoStartup();
                    }
                };
        container.setConnectionFactory(connectionFactory);
        // Topic matches all events
        container.addMessageListener(listenerAdapter, new org.springframework.data.redis.listener.PatternTopic("orchestration:*:events:*"));
        return container;
    }

    @Bean
    public org.springframework.data.redis.listener.adapter.MessageListenerAdapter listenerAdapter(com.platform.controlplane.api.LiveEventController receiver) {
        return new org.springframework.data.redis.listener.adapter.MessageListenerAdapter(receiver);
    }
}
