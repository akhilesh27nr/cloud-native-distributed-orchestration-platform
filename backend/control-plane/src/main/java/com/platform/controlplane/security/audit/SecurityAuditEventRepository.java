package com.platform.controlplane.security.audit;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface SecurityAuditEventRepository extends JpaRepository<AuditEvent, String> {
    List<AuditEvent> findByTenantIdOrderByCreatedAtDesc(String tenantId);
}
