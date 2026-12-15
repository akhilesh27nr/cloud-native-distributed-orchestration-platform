package com.platform.cellrouter.routing;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.ReactiveRedisTemplate;
import org.springframework.stereotype.Service;
import reactor.core.publisher.Mono;

@Service
public class CellRoutingService {

    private final ReactiveRedisTemplate<String, String> redisTemplate;
    private final String defaultCellId;

    public CellRoutingService(ReactiveRedisTemplate<String, String> redisTemplate,
                              @Value("${platform.cell-router.default-cell-id:cell-alpha}") String defaultCellId) {
        this.redisTemplate = redisTemplate;
        this.defaultCellId = defaultCellId;
    }

    public Mono<String> getCellIdForTenant(String tenantId) {
        if (tenantId == null || tenantId.isBlank()) {
            return Mono.just(defaultCellId);
        }
        String routingKey = "cell:routing:" + tenantId.trim();
        return redisTemplate.opsForValue().get(routingKey)
                .filter(cellId -> !cellId.isBlank())
                .defaultIfEmpty(defaultCellId)
                .onErrorReturn(defaultCellId);
    }
}
