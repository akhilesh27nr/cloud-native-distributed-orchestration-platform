package com.platform.controlplane.repository;

import com.platform.controlplane.domain.DataExport;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.UUID;

@Repository
public interface DataExportRepository extends JpaRepository<DataExport, UUID> {
    Page<DataExport> findByTenantId(UUID tenantId, Pageable pageable);
    Page<DataExport> findByTenantIdAndRequesterSubject(UUID tenantId, String requesterSubject, Pageable pageable);
}
