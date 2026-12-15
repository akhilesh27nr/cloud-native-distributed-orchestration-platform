package com.platform.controlplane.repository;

import com.platform.controlplane.domain.ChangeRequest;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.UUID;

@Repository
public interface ChangeRequestRepository extends JpaRepository<ChangeRequest, UUID> {
    Page<ChangeRequest> findByTenantId(UUID tenantId, Pageable pageable);
    Page<ChangeRequest> findByTenantIdAndStatus(UUID tenantId, String status, Pageable pageable);
}
