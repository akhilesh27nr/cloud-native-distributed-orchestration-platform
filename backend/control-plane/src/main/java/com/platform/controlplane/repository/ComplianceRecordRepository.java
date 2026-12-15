package com.platform.controlplane.repository;

import com.platform.controlplane.domain.ComplianceRecord;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;
import java.util.UUID;

@Repository
public interface ComplianceRecordRepository extends JpaRepository<ComplianceRecord, UUID> {
    List<ComplianceRecord> findTop50ByOrderByCheckedAtDesc();
    Page<ComplianceRecord> findAllByOrderByCheckedAtDesc(Pageable pageable);
}
