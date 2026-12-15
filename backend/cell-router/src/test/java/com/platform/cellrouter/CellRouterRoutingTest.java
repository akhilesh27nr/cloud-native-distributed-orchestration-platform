package com.platform.cellrouter;

import com.platform.cellrouter.api.CellAdminController;
import com.platform.cellrouter.domain.CellRegistration;
import com.platform.cellrouter.routing.CellRegistry;
import com.platform.cellrouter.routing.CellRoutingService;
import com.platform.cellrouter.routing.TenantCellRoutingFilter;
import org.junit.jupiter.api.Test;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.RouteToRequestUrlFilter;
import org.springframework.data.redis.core.ReactiveHashOperations;
import org.springframework.data.redis.core.ReactiveRedisTemplate;
import org.springframework.data.redis.core.ReactiveValueOperations;
import org.springframework.mock.http.server.reactive.MockServerHttpRequest;
import org.springframework.mock.web.server.MockServerWebExchange;
import org.springframework.web.server.ResponseStatusException;
import reactor.core.publisher.Mono;
import reactor.test.StepVerifier;

import java.net.URI;
import java.time.Duration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.cloud.gateway.support.ServerWebExchangeUtils.GATEWAY_REQUEST_URL_ATTR;

class CellRouterRoutingTest {

    @SuppressWarnings("unchecked")
    private final ReactiveRedisTemplate<String, String> redisTemplate = mock(ReactiveRedisTemplate.class);
    @SuppressWarnings("unchecked")
    private final ReactiveValueOperations<String, String> valueOps = mock(ReactiveValueOperations.class);
    @SuppressWarnings("unchecked")
    private final ReactiveHashOperations<String, Object, Object> hashOps = mock(ReactiveHashOperations.class);

    @Test
    void filterRunsAfterRouteToRequestUrlFilterAndRewritesUrl() {
        when(redisTemplate.opsForValue()).thenReturn(valueOps);
        when(redisTemplate.opsForHash()).thenReturn(hashOps);
        when(valueOps.get("cell:routing:tenant-beta")).thenReturn(Mono.just("cell-beta"));
        when(hashOps.get("cell:registry:cell-beta", "url")).thenReturn(Mono.just("http://cell-beta:8085"));

        CellRoutingService routingService = new CellRoutingService(redisTemplate, "cell-alpha");
        CellRegistry registry = new CellRegistry(redisTemplate, "cell-alpha", "http://localhost:8081");
        TenantCellRoutingFilter filter = new TenantCellRoutingFilter(routingService, registry);

        assertThat(filter.getOrder()).isGreaterThan(RouteToRequestUrlFilter.ROUTE_TO_URL_FILTER_ORDER);

        MockServerHttpRequest request = MockServerHttpRequest
                .get("http://gateway/api/v1/workflows?page=1")
                .header("X-Tenant-ID", "tenant-beta")
                .build();
        MockServerWebExchange exchange = MockServerWebExchange.from(request);
        exchange.getAttributes().put(GATEWAY_REQUEST_URL_ATTR, URI.create("http://dummy/api/v1/workflows?page=1"));

        GatewayFilterChain chain = mock(GatewayFilterChain.class);
        when(chain.filter(exchange)).thenReturn(Mono.empty());

        StepVerifier.create(filter.filter(exchange, chain))
                .verifyComplete();

        URI routed = exchange.getAttribute(GATEWAY_REQUEST_URL_ATTR);
        assertThat(routed).isEqualTo(URI.create("http://cell-beta:8085/api/v1/workflows?page=1"));
    }

    @Test
    void fallsBackToDefaultCellOnRedisError() {
        when(redisTemplate.opsForValue()).thenReturn(valueOps);
        when(redisTemplate.opsForHash()).thenReturn(hashOps);
        when(valueOps.get("cell:routing:tenant-err")).thenReturn(Mono.error(new RuntimeException("Redis offline")));
        when(hashOps.get("cell:registry:cell-gamma", "url")).thenReturn(Mono.error(new RuntimeException("Redis offline")));

        CellRoutingService routingService = new CellRoutingService(redisTemplate, "cell-alpha");
        CellRegistry registry = new CellRegistry(redisTemplate, "cell-alpha", "http://localhost:8081");

        StepVerifier.create(routingService.getCellIdForTenant("tenant-err"))
                .expectNext("cell-alpha")
                .verifyComplete();

        StepVerifier.create(registry.getCellUrl("cell-gamma"))
                .expectNext("http://localhost:8081")
                .verifyComplete();
    }

    @Test
    void adminControllerValidatesCellRegistrationAndAppliesTtl() {
        when(redisTemplate.opsForValue()).thenReturn(valueOps);
        when(redisTemplate.opsForHash()).thenReturn(hashOps);
        when(hashOps.putAll(eq("cell:registry:cell-beta"), anyMap())).thenReturn(Mono.just(true));
        when(valueOps.set(eq("cell:routing:t1"), eq("cell-beta"), any(Duration.class))).thenReturn(Mono.just(true));

        CellAdminController controller = new CellAdminController(redisTemplate, 300, "");

        CellRegistration valid = CellRegistration.builder()
                .cellId("cell-beta")
                .cellUrl("http://localhost:8091")
                .build();

        StepVerifier.create(controller.registerCell(null, valid)).verifyComplete();
        StepVerifier.create(controller.assignTenantToCell(null, "t1", "cell-beta")).verifyComplete();
        verify(valueOps).set("cell:routing:t1", "cell-beta", Duration.ofSeconds(300));

        CellRegistration badUrl = CellRegistration.builder()
                .cellId("cell-bad")
                .cellUrl("ftp://invalid")
                .build();
        StepVerifier.create(controller.registerCell(null, badUrl))
                .expectError(ResponseStatusException.class)
                .verify();
    }
}
