package com.platform.controlplane.repository;

import com.platform.controlplane.domain.AlertRule;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface AlertRuleRepository extends JpaRepository<AlertRule, UUID> {
    List<AlertRule> findByTenantId(String tenantId);
    List<AlertRule> findByEnabledTrue();
}
