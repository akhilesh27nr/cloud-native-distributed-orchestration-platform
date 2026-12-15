package com.platform.controlplane.security.apikey;

import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.core.GrantedAuthority;

import java.util.Collection;

public class ApiKeyAuthenticationToken extends AbstractAuthenticationToken {

    private final String apiKey;
    private final ApiKey apiKeyEntity;

    public ApiKeyAuthenticationToken(String apiKey) {
        super(null);
        this.apiKey = apiKey;
        this.apiKeyEntity = null;
        setAuthenticated(false);
    }

    public ApiKeyAuthenticationToken(String apiKey, ApiKey apiKeyEntity, Collection<? extends GrantedAuthority> authorities) {
        super(authorities);
        this.apiKey = apiKey;
        this.apiKeyEntity = apiKeyEntity;
        setAuthenticated(true);
    }

    @Override
    public Object getCredentials() {
        return apiKey;
    }

    @Override
    public Object getPrincipal() {
        return apiKeyEntity != null ? apiKeyEntity.getCreatedBy() : null;
    }

    public ApiKey getApiKeyEntity() {
        return apiKeyEntity;
    }
}
