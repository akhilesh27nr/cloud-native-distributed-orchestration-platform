package com.platform.controlplane.repository;

import com.platform.controlplane.domain.OutboxMessage;
import com.platform.controlplane.domain.OutboxMessage.OutboxStatus;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

@Repository
public interface OutboxMessageRepository extends JpaRepository<OutboxMessage, UUID> {
    List<OutboxMessage> findByStatusAndNextAttemptAtBeforeOrderByCreatedAtAsc(OutboxStatus status, OffsetDateTime now, Pageable pageable);
    
    org.springframework.data.domain.Page<OutboxMessage> findByStatus(OutboxStatus status, Pageable pageable);

    @Query(value = "SELECT * FROM outbox_messages WHERE (status = 'PENDING' OR status = 'RETRY_SCHEDULED' OR (status = 'PROCESSING' AND lock_expiry < :now)) AND next_attempt_at < :now ORDER BY created_at ASC LIMIT :limit FOR UPDATE SKIP LOCKED", nativeQuery = true)
    List<OutboxMessage> findAndLockNextPendingMessages(@Param("now") OffsetDateTime now, @Param("limit") int limit);
}
