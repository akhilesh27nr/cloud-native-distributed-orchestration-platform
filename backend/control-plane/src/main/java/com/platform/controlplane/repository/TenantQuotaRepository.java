package com.platform.controlplane.repository;

import com.platform.controlplane.domain.TenantQuota;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.UUID;

@Repository
public interface TenantQuotaRepository extends JpaRepository<TenantQuota, UUID> {
}
