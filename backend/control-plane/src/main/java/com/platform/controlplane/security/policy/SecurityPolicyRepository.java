package com.platform.controlplane.security.policy;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface SecurityPolicyRepository extends JpaRepository<SecurityPolicy, String> {
    List<SecurityPolicy> findByTenantId(String tenantId);
}
