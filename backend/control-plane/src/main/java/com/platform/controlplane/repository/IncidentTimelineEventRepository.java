package com.platform.controlplane.repository;

import com.platform.controlplane.domain.IncidentTimelineEvent;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface IncidentTimelineEventRepository extends JpaRepository<IncidentTimelineEvent, UUID> {
    List<IncidentTimelineEvent> findByIncidentIdOrderByTimestampAsc(UUID incidentId);
}
