package com.platform.controlplane.repository;

import com.platform.controlplane.domain.AutomationAudit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface AutomationAuditRepository extends JpaRepository<AutomationAudit, UUID> {
    List<AutomationAudit> findByAutomationActionIdOrderByCreatedAtDesc(UUID automationActionId);
}
