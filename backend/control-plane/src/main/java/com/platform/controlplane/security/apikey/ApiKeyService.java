package com.platform.controlplane.security.apikey;

import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
public class ApiKeyService {
    private final ApiKeyRepository repository;
    private final PasswordEncoder passwordEncoder = new BCryptPasswordEncoder();

    public ApiKeyService(ApiKeyRepository repository) {
        this.repository = repository;
    }

    public String generateKey(String name, String tenantId, String namespaceId, String scopes, String createdBy) {
        String rawKey = UUID.randomUUID().toString().replace("-", "") + UUID.randomUUID().toString().replace("-", "");
        
        ApiKey apiKey = new ApiKey();
        apiKey.setId(UUID.randomUUID().toString());
        apiKey.setName(name);
        apiKey.setHashedKey(passwordEncoder.encode(rawKey));
        apiKey.setTenantId(tenantId);
        apiKey.setNamespaceId(namespaceId);
        apiKey.setScopes(scopes);
        apiKey.setCreatedBy(createdBy);
        apiKey.setCreatedAt(Instant.now());
        apiKey.setRevoked(false);

        repository.save(apiKey);
        
        return apiKey.getId() + "." + rawKey; // Format: id.rawKey
    }

    public List<ApiKey> getApiKeys(String tenantId) {
        return repository.findByTenantId(tenantId);
    }

    public void revokeKey(String id) {
        repository.findById(id).ifPresent(key -> {
            key.setRevoked(true);
            repository.save(key);
        });
    }

    public ApiKey validateKey(String id, String rawKey) {
        return repository.findById(id)
                .filter(key -> !key.isRevoked())
                .filter(key -> passwordEncoder.matches(rawKey, key.getHashedKey()))
                .map(key -> {
                    key.setLastUsedAt(Instant.now());
                    return repository.save(key);
                })
                .orElse(null);
    }
}
