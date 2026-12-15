package com.platform.controlplane.repository;

import com.platform.controlplane.domain.OperatorSearchHistory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface OperatorSearchHistoryRepository extends JpaRepository<OperatorSearchHistory, UUID> {
    List<OperatorSearchHistory> findByTenantIdAndOperatorIdOrderByCreatedAtDesc(UUID tenantId, String operatorId, Pageable pageable);
    void deleteByTenantIdAndOperatorId(UUID tenantId, String operatorId);
}
