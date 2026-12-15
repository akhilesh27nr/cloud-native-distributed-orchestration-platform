package com.platform.controlplane.domain;

import jakarta.persistence.*;
import java.time.OffsetDateTime;

@Entity
@Table(name = "consumed_messages")
@IdClass(ConsumedMessageId.class)
public class ConsumedMessage {

    @Id
    @Column(name = "consumer_name", length = 100)
    private String consumerName;

    @Id
    @Column(name = "message_id", length = 100)
    private String messageId;

    @Column(name = "consumed_timestamp", nullable = false)
    private OffsetDateTime consumedTimestamp = OffsetDateTime.now();

    @Column(name = "status", length = 50)
    private String status;

    public ConsumedMessage() {}

    public ConsumedMessage(String consumerName, String messageId, String status) {
        this.consumerName = consumerName;
        this.messageId = messageId;
        this.status = status;
    }

    // Getters and Setters
    public String getConsumerName() {
        return consumerName;
    }

    public void setConsumerName(String consumerName) {
        this.consumerName = consumerName;
    }

    public String getMessageId() {
        return messageId;
    }

    public void setMessageId(String messageId) {
        this.messageId = messageId;
    }

    public OffsetDateTime getConsumedTimestamp() {
        return consumedTimestamp;
    }

    public void setConsumedTimestamp(OffsetDateTime consumedTimestamp) {
        this.consumedTimestamp = consumedTimestamp;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }
}
