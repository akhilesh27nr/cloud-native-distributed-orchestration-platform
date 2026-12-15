package com.platform.controlplane.domain;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "execution_log_chunks",
       uniqueConstraints = @UniqueConstraint(columnNames = {"task_execution_id", "sequence_number"}))
public class ExecutionLogChunk {

    public enum LogStream {
        STDOUT,
        STDERR,
        SYSTEM,
        PROGRESS,
        STRUCTURED
    }

    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "task_execution_id", nullable = false)
    private TaskExecution taskExecution;

    @Column(name = "sequence_number", nullable = false)
    private long sequenceNumber;

    @Enumerated(EnumType.STRING)
    @Column(name = "stream", nullable = false, length = 50)
    private LogStream stream;

    @Column(name = "content", columnDefinition = "TEXT")
    private String content;

    @Column(name = "workflow_execution_id")
    private UUID workflowExecutionId;

    @Column(name = "node_execution_id")
    private UUID nodeExecutionId;

    @Column(name = "worker_id")
    private UUID workerId;

    @Column(name = "attempt_number", nullable = false)
    private int attemptNumber = 1;

    @Column(name = "log_level", length = 50)
    private String logLevel;

    @Column(name = "correlation_id")
    private String correlationId;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt = OffsetDateTime.now();

    @Column(name = "archive_object_key")
    private String archiveObjectKey;

    public ExecutionLogChunk() {
        this.id = UUID.randomUUID();
    }

    public ExecutionLogChunk(TaskExecution taskExecution, long sequenceNumber, LogStream stream, String content) {
        this();
        this.taskExecution = taskExecution;
        this.sequenceNumber = sequenceNumber;
        this.stream = stream;
        this.content = content;
    }

    // Getters and Setters
    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
    }

    public TaskExecution getTaskExecution() {
        return taskExecution;
    }

    public void setTaskExecution(TaskExecution taskExecution) {
        this.taskExecution = taskExecution;
    }

    public long getSequenceNumber() {
        return sequenceNumber;
    }

    public void setSequenceNumber(long sequenceNumber) {
        this.sequenceNumber = sequenceNumber;
    }

    public LogStream getStream() {
        return stream;
    }

    public void setStream(LogStream stream) {
        this.stream = stream;
    }

    public String getContent() {
        return content;
    }

    public void setContent(String content) {
        this.content = content;
    }

    public OffsetDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(OffsetDateTime createdAt) {
        this.createdAt = createdAt;
    }

    public String getArchiveObjectKey() {
        return archiveObjectKey;
    }

    public void setArchiveObjectKey(String archiveObjectKey) {
        this.archiveObjectKey = archiveObjectKey;
    }

    public UUID getWorkflowExecutionId() {
        return workflowExecutionId;
    }

    public void setWorkflowExecutionId(UUID workflowExecutionId) {
        this.workflowExecutionId = workflowExecutionId;
    }

    public UUID getNodeExecutionId() {
        return nodeExecutionId;
    }

    public void setNodeExecutionId(UUID nodeExecutionId) {
        this.nodeExecutionId = nodeExecutionId;
    }

    public UUID getWorkerId() {
        return workerId;
    }

    public void setWorkerId(UUID workerId) {
        this.workerId = workerId;
    }

    public int getAttemptNumber() {
        return attemptNumber;
    }

    public void setAttemptNumber(int attemptNumber) {
        this.attemptNumber = attemptNumber;
    }

    public String getLogLevel() {
        return logLevel;
    }

    public void setLogLevel(String logLevel) {
        this.logLevel = logLevel;
    }

    public String getCorrelationId() {
        return correlationId;
    }

    public void setCorrelationId(String correlationId) {
        this.correlationId = correlationId;
    }
}
