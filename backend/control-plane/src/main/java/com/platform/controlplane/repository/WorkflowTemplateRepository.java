package com.platform.controlplane.repository;

import com.platform.controlplane.domain.WorkflowTemplate;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;
import java.util.UUID;

@Repository
public interface WorkflowTemplateRepository extends JpaRepository<WorkflowTemplate, UUID> {
    List<WorkflowTemplate> findByPublishedTrue();
    List<WorkflowTemplate> findByCategory(String category);
    List<WorkflowTemplate> findByTenantId(UUID tenantId);
}
