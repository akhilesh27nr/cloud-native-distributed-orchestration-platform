package com.platform.cellrouter.api;

import com.platform.cellrouter.domain.CellRegistration;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.ReactiveRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import reactor.core.publisher.Mono;

import java.net.URI;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.HashMap;
import java.util.Map;

@RestController
@RequestMapping("/internal/admin")
public class CellAdminController {

    private final ReactiveRedisTemplate<String, String> redisTemplate;
    private final long routingTtlSeconds;
    private final String adminSecret;

    public CellAdminController(
            ReactiveRedisTemplate<String, String> redisTemplate,
            @Value("${platform.cell-router.redis-routing-ttl-seconds:300}") long routingTtlSeconds,
            @Value("${platform.cell-router.admin-secret:}") String adminSecret) {
        this.redisTemplate = redisTemplate;
        this.routingTtlSeconds = routingTtlSeconds;
        this.adminSecret = adminSecret != null ? adminSecret : "";
    }

    @PostMapping("/cells/register")
    public Mono<Void> registerCell(
            @RequestHeader(value = "X-Internal-Secret", required = false) String secretHeader,
            @RequestBody CellRegistration registration) {
        if (!isSecretValid(secretHeader)) {
            return Mono.error(new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid internal admin secret"));
        }
        if (registration == null || isBlank(registration.getCellId()) || isBlank(registration.getCellUrl())) {
            return Mono.error(new ResponseStatusException(HttpStatus.BAD_REQUEST, "cellId and cellUrl are required"));
        }
        if (!isValidHttpUrl(registration.getCellUrl())) {
            return Mono.error(new ResponseStatusException(HttpStatus.BAD_REQUEST, "cellUrl must be a valid http/https URL"));
        }

        String registryKey = "cell:registry:" + registration.getCellId().trim();
        Map<String, String> fields = new HashMap<>();
        fields.put("url", registration.getCellUrl().trim());
        fields.put("region", !isBlank(registration.getRegion()) ? registration.getRegion().trim() : "default");
        fields.put("status", !isBlank(registration.getStatus()) ? registration.getStatus().trim() : "ACTIVE");
        fields.put("heartbeatAt", (registration.getHeartbeatAt() != null
                ? registration.getHeartbeatAt()
                : OffsetDateTime.now()).toString());

        return redisTemplate.opsForHash().putAll(registryKey, fields).then();
    }

    @PostMapping("/tenants/{tenantId}/assign-cell")
    public Mono<Void> assignTenantToCell(
            @RequestHeader(value = "X-Internal-Secret", required = false) String secretHeader,
            @PathVariable String tenantId,
            @RequestParam String cellId) {
        if (!isSecretValid(secretHeader)) {
            return Mono.error(new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid internal admin secret"));
        }
        if (isBlank(tenantId) || isBlank(cellId)) {
            return Mono.error(new ResponseStatusException(HttpStatus.BAD_REQUEST, "tenantId and cellId must not be blank"));
        }

        String routingKey = "cell:routing:" + tenantId.trim();
        String normalizedCellId = cellId.trim();
        if (routingTtlSeconds > 0) {
            return redisTemplate.opsForValue().set(routingKey, normalizedCellId, Duration.ofSeconds(routingTtlSeconds)).then();
        }
        return redisTemplate.opsForValue().set(routingKey, normalizedCellId).then();
    }

    private boolean isSecretValid(String secretHeader) {
        return adminSecret.isEmpty() || adminSecret.equals(secretHeader);
    }

    private boolean isValidHttpUrl(String url) {
        try {
            URI uri = URI.create(url.trim());
            String scheme = uri.getScheme();
            return scheme != null
                    && (scheme.equalsIgnoreCase("http") || scheme.equalsIgnoreCase("https"))
                    && uri.getHost() != null;
        } catch (IllegalArgumentException e) {
            return false;
        }
    }

    private boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
