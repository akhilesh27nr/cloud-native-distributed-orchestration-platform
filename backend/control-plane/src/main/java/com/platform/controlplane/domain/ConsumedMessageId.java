package com.platform.controlplane.domain;

import java.io.Serializable;
import java.util.Objects;

public class ConsumedMessageId implements Serializable {
    private String consumerName;
    private String messageId;

    public ConsumedMessageId() {}

    public ConsumedMessageId(String consumerName, String messageId) {
        this.consumerName = consumerName;
        this.messageId = messageId;
    }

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

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (o == null || getClass() != o.getClass()) return false;
        ConsumedMessageId that = (ConsumedMessageId) o;
        return Objects.equals(consumerName, that.consumerName) &&
                Objects.equals(messageId, that.messageId);
    }

    @Override
    public int hashCode() {
        return Objects.hash(consumerName, messageId);
    }
}
