package com.platform.cellrouter.routing;

import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import java.net.URI;

import static org.springframework.cloud.gateway.support.ServerWebExchangeUtils.GATEWAY_REQUEST_URL_ATTR;

@Component
public class TenantCellRoutingFilter implements GlobalFilter, Ordered {

    private final CellRoutingService cellRoutingService;
    private final CellRegistry cellRegistry;

    public TenantCellRoutingFilter(CellRoutingService cellRoutingService, CellRegistry cellRegistry) {
        this.cellRoutingService = cellRoutingService;
        this.cellRegistry = cellRegistry;
    }

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        String tenantId = extractTenantId(exchange);

        return cellRoutingService.getCellIdForTenant(tenantId)
                .flatMap(cellRegistry::getCellUrl)
                .map(URI::create)
                .flatMap(targetUri -> {
                    URI requestUrl = exchange.getAttribute(GATEWAY_REQUEST_URL_ATTR);
                    if (requestUrl == null) {
                        requestUrl = exchange.getRequest().getURI();
                    }

                    String base = targetUri.toString();
                    if (base.endsWith("/")) {
                        base = base.substring(0, base.length() - 1);
                    }
                    String rawPath = requestUrl.getRawPath() != null ? requestUrl.getRawPath() : "";
                    String querySuffix = requestUrl.getRawQuery() != null ? "?" + requestUrl.getRawQuery() : "";
                    URI newUrl = URI.create(base + rawPath + querySuffix);

                    exchange.getAttributes().put(GATEWAY_REQUEST_URL_ATTR, newUrl);
                    return chain.filter(exchange);
                });
    }

    private String extractTenantId(ServerWebExchange exchange) {
        // Look for X-Tenant-ID header
        String headerTenantId = exchange.getRequest().getHeaders().getFirst("X-Tenant-ID");
        if (headerTenantId != null && !headerTenantId.isBlank()) {
            return headerTenantId.trim();
        }

        // Alternatively, extract from path e.g., /api/v1/tenants/{tenantId}/...
        String path = exchange.getRequest().getURI().getPath();
        if (path != null && path.contains("/tenants/")) {
            String[] segments = path.split("/");
            for (int i = 0; i < segments.length - 1; i++) {
                if ("tenants".equals(segments[i]) && !segments[i + 1].isBlank()) {
                    return segments[i + 1].trim();
                }
            }
        }
        return null;
    }

    @Override
    public int getOrder() {
        // Must execute after RouteToRequestUrlFilter (10000) populates GATEWAY_REQUEST_URL_ATTR
        return 10001;
    }
}
