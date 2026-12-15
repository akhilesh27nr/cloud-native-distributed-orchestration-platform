package com.platform.controlplane.security.apikey;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ApiKeyRepository extends JpaRepository<ApiKey, String> {
    List<ApiKey> findByTenantId(String tenantId);
}
