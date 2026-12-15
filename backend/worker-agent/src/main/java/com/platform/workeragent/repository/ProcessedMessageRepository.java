package com.platform.workeragent.repository;

import com.platform.workeragent.domain.ProcessedMessage;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.UUID;

import org.springframework.transaction.annotation.Transactional;

@Repository
public interface ProcessedMessageRepository extends JpaRepository<ProcessedMessage, UUID> {
    boolean existsByMessageId(String messageId);
    
    @Transactional
    void deleteByMessageIdAndConsumerName(String messageId, String consumerName);
}
