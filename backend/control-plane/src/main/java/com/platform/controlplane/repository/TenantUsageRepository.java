package com.platform.controlplane.repository;

import com.platform.controlplane.domain.TenantUsage;
import com.platform.controlplane.domain.TenantUsageId;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface TenantUsageRepository extends JpaRepository<TenantUsage, TenantUsageId> {
}
