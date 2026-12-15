package com.platform.aggregator.api;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.data.redis.core.ReactiveRedisTemplate;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
public class GlobalAggregatorController {

    private final ReactiveRedisTemplate<String, String> redisTemplate;
    private final WebClient webClient;
    private final String defaultCellId;
    private final String defaultCellUrl;
    private final Duration healthTimeout;

    public GlobalAggregatorController(
            ReactiveRedisTemplate<String, String> redisTemplate,
            WebClient.Builder webClientBuilder,
            @Value("${platform.aggregator.default-cell-id:cell-alpha}") String defaultCellId,
            @Value("${platform.aggregator.default-cell-url:http://localhost:8081}") String defaultCellUrl,
            @Value("${platform.aggregator.health-timeout-ms:1500}") long healthTimeoutMs) {
        this.redisTemplate = redisTemplate;
        this.webClient = webClientBuilder.build();
        this.defaultCellId = defaultCellId;
        this.defaultCellUrl = defaultCellUrl;
        this.healthTimeout = Duration.ofMillis(Math.max(200, healthTimeoutMs));
    }

    @GetMapping("/health")
    public Mono<Map<String, Object>> health() {
        return Mono.just(Map.of(
                "status", "UP",
                "service", "global-dashboard-aggregator",
                "timestamp", Instant.now().toString()
        ));
    }

    @GetMapping("/api/v1/global/cells")
    public Mono<List<Map<String, Object>>> listCells() {
        return redisTemplate.keys("cell:registry:*")
                .flatMap(key -> redisTemplate.opsForHash().entries(key)
                        .collectMap(e -> String.valueOf(e.getKey()), e -> String.valueOf(e.getValue()))
                        .map(entries -> {
                            String cellId = key.replaceFirst("^cell:registry:", "");
                            Map<String, Object> cell = new LinkedHashMap<>();
                            cell.put("cellId", cellId);
                            cell.put("url", entries.getOrDefault("url", defaultCellUrl));
                            cell.put("region", entries.getOrDefault("region", "default"));
                            cell.put("status", entries.getOrDefault("status", "ACTIVE"));
                            cell.put("heartbeatAt", entries.get("heartbeatAt"));
                            return cell;
                        }))
                .collectList()
                .onErrorReturn(List.of())
                .map(cells -> {
                    if (cells.isEmpty()) {
                        Map<String, Object> fallback = new LinkedHashMap<>();
                        fallback.put("cellId", defaultCellId);
                        fallback.put("url", defaultCellUrl);
                        fallback.put("region", "local");
                        fallback.put("status", "ACTIVE");
                        return List.of(fallback);
                    }
                    return cells;
                });
    }

    @GetMapping("/api/v1/global/overview")
    public Mono<Map<String, Object>> getGlobalOverview() {
        return listCells().flatMap(cells ->
                Flux.fromIterable(cells)
                        .flatMap(cell -> probeCellHealth(cell))
                        .collectList()
                        .map(probed -> {
                            long healthy = probed.stream()
                                    .filter(c -> "UP".equalsIgnoreCase(String.valueOf(c.get("health"))))
                                    .count();
                            Map<String, Object> result = new LinkedHashMap<>();
                            result.put("totalCells", probed.size());
                            result.put("healthyCells", healthy);
                            result.put("unhealthyCells", probed.size() - healthy);
                            result.put("cells", probed);
                            result.put("timestamp", Instant.now().toString());
                            return result;
                        }));
    }

    private Mono<Map<String, Object>> probeCellHealth(Map<String, Object> cell) {
        String baseUrl = String.valueOf(cell.getOrDefault("url", defaultCellUrl));
        String trimmed = baseUrl.endsWith("/") ? baseUrl.substring(0, baseUrl.length() - 1) : baseUrl;
        return webClient.get()
                .uri(trimmed + "/actuator/health")
                .accept(MediaType.APPLICATION_JSON)
                .retrieve()
                .bodyToMono(new ParameterizedTypeReference<Map<String, Object>>() {})
                .timeout(healthTimeout)
                .map(body -> {
                    Map<String, Object> copy = new LinkedHashMap<>(cell);
                    copy.put("health", String.valueOf(body.getOrDefault("status", "UP")));
                    return copy;
                })
                .onErrorResume(err -> {
                    Map<String, Object> copy = new LinkedHashMap<>(cell);
                    copy.put("health", "UNREACHABLE");
                    return Mono.just(copy);
                });
    }
}
