package com.platform.controlplane.security.apikey;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;
import java.io.IOException;
import java.util.Arrays;
import java.util.List;
import java.util.stream.Collectors;

public class ApiKeyAuthenticationFilter extends OncePerRequestFilter {

    private final ApiKeyService apiKeyService;

    public ApiKeyAuthenticationFilter(ApiKeyService apiKeyService) {
        this.apiKeyService = apiKeyService;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {
        String authHeader = request.getHeader("Authorization");

        if (authHeader != null && authHeader.startsWith("ApiKey ")) {
            String token = authHeader.substring(7);
            String[] parts = token.split("\\.");
            
            if (parts.length == 2) {
                String id = parts[0];
                String rawKey = parts[1];
                
                ApiKey apiKeyEntity = apiKeyService.validateKey(id, rawKey);
                
                if (apiKeyEntity != null) {
                    List<SimpleGrantedAuthority> authorities = Arrays.stream(apiKeyEntity.getScopes().split(","))
                            .map(scope -> new SimpleGrantedAuthority("ROLE_" + scope.trim()))
                            .collect(Collectors.toList());
                    
                    ApiKeyAuthenticationToken authentication = new ApiKeyAuthenticationToken(token, apiKeyEntity, authorities);
                    SecurityContextHolder.getContext().setAuthentication(authentication);
                }
            }
        }

        filterChain.doFilter(request, response);
    }
}
