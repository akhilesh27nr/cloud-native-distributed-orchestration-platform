package com.platform.controlplane.repository;

import com.platform.controlplane.domain.ConsumedMessage;
import com.platform.controlplane.domain.ConsumedMessageId;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface ConsumedMessageRepository extends JpaRepository<ConsumedMessage, ConsumedMessageId> {
}
