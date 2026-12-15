package com.platform.cellrouter.routing;

import com.platform.cellrouter.domain.CellRegistration;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.ReactiveRedisTemplate;
import org.springframework.stereotype.Service;
import reactor.core.publisher.Mono;

@Service
public class CellRegistry {

    private final ReactiveRedisTemplate<String, String> redisTemplate;
    private final String defaultCellId;
    private final String defaultCellUrl;

    public CellRegistry(ReactiveRedisTemplate<String, String> redisTemplate,
                        @Value("${platform.cell-router.default-cell-id:cell-alpha}") String defaultCellId,
                        @Value("${platform.cell-router.default-cell-url:http://localhost:8081}") String defaultCellUrl) {
        this.redisTemplate = redisTemplate;
        this.defaultCellId = defaultCellId;
        this.defaultCellUrl = defaultCellUrl;
    }

    public Mono<String> getCellUrl(String cellId) {
        if (cellId == null || cellId.isBlank() || cellId.equals(defaultCellId)) {
            return Mono.just(defaultCellUrl);
        }
        String registryKey = "cell:registry:" + cellId;
        return redisTemplate.opsForHash().get(registryKey, "url")
                .map(Object::toString)
                .filter(url -> !url.isBlank())
                .defaultIfEmpty(defaultCellUrl)
                .onErrorReturn(defaultCellUrl);
    }
}
