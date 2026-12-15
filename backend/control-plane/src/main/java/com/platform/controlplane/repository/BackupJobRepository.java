package com.platform.controlplane.repository;

import com.platform.controlplane.domain.BackupJob;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.UUID;

@Repository
public interface BackupJobRepository extends JpaRepository<BackupJob, UUID> {
    Page<BackupJob> findByTenantId(String tenantId, Pageable pageable);
}
