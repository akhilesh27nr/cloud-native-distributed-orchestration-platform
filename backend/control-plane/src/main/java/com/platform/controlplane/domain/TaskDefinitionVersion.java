package com.platform.controlplane.domain;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "task_definition_versions",
       uniqueConstraints = @UniqueConstraint(columnNames = {"task_definition_id", "version_number"}))
public class TaskDefinitionVersion {

    public enum ExecutionType {
        JAVA_HANDLER,
        LOCAL_PROCESS,
        CONTAINER,
        KUBERNETES_JOB,
        WAIT_FOR_EVENT
    }

    public enum ConcurrencyPolicy {
        ALLOW,
        FORBID,
        REPLACE
    }

    @Id
    private UUID id;

    @com.fasterxml.jackson.annotation.JsonIgnore
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "task_definition_id", nullable = false)
    private TaskDefinition taskDefinition;

    @Column(name = "version_number", nullable = false)
    private int versionNumber;

    @Enumerated(EnumType.STRING)
    @Column(name = "execution_type", nullable = false, length = 50)
    private ExecutionType executionType;

    @Column(name = "handler_key")
    private String handlerKey;

    @Column(name = "container_image")
    private String containerImage;

    @Column(name = "image_digest")
    private String imageDigest;

    @Column(name = "command_template", columnDefinition = "TEXT")
    private String commandTemplate; // JSON list

    @Column(name = "input_schema", columnDefinition = "TEXT")
    private String inputSchema; // JSON Schema

    @Column(name = "default_input", columnDefinition = "TEXT")
    private String defaultInput; // JSON string

    @Column(name = "output_schema", columnDefinition = "TEXT")
    private String outputSchema;

    @Column(name = "timeout_seconds", nullable = false)
    private int timeoutSeconds = 3600;

    @Column(name = "sla_seconds")
    private Integer slaSeconds;

    @Column(name = "max_retries", nullable = false)
    private int maxRetries = 3;

    @Column(name = "retry_backoff_seconds", nullable = false)
    private int retryBackoffSeconds = 30;

    @Column(name = "max_retry_backoff_seconds", nullable = false)
    private int maxRetryBackoffSeconds = 3600;


    @Column(name = "retryable_failure_codes", length = 255)
    private String retryableFailureCodes;

    @Enumerated(EnumType.STRING)
    @Column(name = "concurrency_policy", nullable = false, length = 50)
    private ConcurrencyPolicy concurrencyPolicy = ConcurrencyPolicy.ALLOW;

    @Column(name = "max_concurrent_runs", nullable = false)
    private int maxConcurrentRuns = 1;

    @Column(name = "required_capabilities", columnDefinition = "TEXT")
    private String requiredCapabilities; // JSON map

    @Column(name = "resource_profile_key", length = 100)
    private String resourceProfileKey;

    @Column(name = "queue_key", nullable = false, length = 100)
    private String queueKey;

    @Column(name = "artifact_policy", columnDefinition = "TEXT")
    private String artifactPolicy;

    @Column(name = "sensitive_input_paths", columnDefinition = "TEXT")
    private String sensitiveInputPaths;

    @Column(name = "published", nullable = false)
    private boolean published = false;

    @Column(name = "created_by")
    private String createdBy;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt = OffsetDateTime.now();

    public TaskDefinitionVersion() {
        this.id = UUID.randomUUID();
    }

        @Column(name = "tenant_id")
    private UUID tenantId;

    public UUID getTenantId() { return tenantId; }
    public void setTenantId(UUID tenantId) { this.tenantId = tenantId; }

    // Getters and Setters
    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
    }

    public TaskDefinition getTaskDefinition() {
        return taskDefinition;
    }

    public void setTaskDefinition(TaskDefinition taskDefinition) {
        this.taskDefinition = taskDefinition;
    }

    public int getVersionNumber() {
        return versionNumber;
    }

    public void setVersionNumber(int versionNumber) {
        this.versionNumber = versionNumber;
    }

    public ExecutionType getExecutionType() {
        return executionType;
    }

    public void setExecutionType(ExecutionType executionType) {
        this.executionType = executionType;
    }

    public String getHandlerKey() {
        return handlerKey;
    }

    public void setHandlerKey(String handlerKey) {
        this.handlerKey = handlerKey;
    }

    public String getContainerImage() {
        return containerImage;
    }

    public void setContainerImage(String containerImage) {
        this.containerImage = containerImage;
    }

    public String getImageDigest() {
        return imageDigest;
    }

    public void setImageDigest(String imageDigest) {
        this.imageDigest = imageDigest;
    }

    public String getCommandTemplate() {
        return commandTemplate;
    }

    public void setCommandTemplate(String commandTemplate) {
        this.commandTemplate = commandTemplate;
    }

    public String getInputSchema() {
        return inputSchema;
    }

    public void setInputSchema(String inputSchema) {
        this.inputSchema = inputSchema;
    }

    public String getDefaultInput() {
        return defaultInput;
    }

    public void setDefaultInput(String defaultInput) {
        this.defaultInput = defaultInput;
    }

    public String getOutputSchema() {
        return outputSchema;
    }

    public void setOutputSchema(String outputSchema) {
        this.outputSchema = outputSchema;
    }

    public int getTimeoutSeconds() {
        return timeoutSeconds;
    }

    public void setTimeoutSeconds(int timeoutSeconds) {
        this.timeoutSeconds = timeoutSeconds;
    }

    public Integer getSlaSeconds() {
        return slaSeconds;
    }

    public void setSlaSeconds(Integer slaSeconds) {
        this.slaSeconds = slaSeconds;
    }

    public int getMaxRetries() {
        return maxRetries;
    }

    public void setMaxRetries(int maxRetries) {
        this.maxRetries = maxRetries;
    }

    public int getRetryBackoffSeconds() {
        return retryBackoffSeconds;
    }

    public void setRetryBackoffSeconds(int retryBackoffSeconds) {
        this.retryBackoffSeconds = retryBackoffSeconds;
    }

    public int getMaxRetryBackoffSeconds() {
        return maxRetryBackoffSeconds;
    }

    public void setMaxRetryBackoffSeconds(int maxRetryBackoffSeconds) {
        this.maxRetryBackoffSeconds = maxRetryBackoffSeconds;
    }

    public String getRetryableFailureCodes() {
        return retryableFailureCodes;
    }

    public void setRetryableFailureCodes(String retryableFailureCodes) {
        this.retryableFailureCodes = retryableFailureCodes;
    }

    public ConcurrencyPolicy getConcurrencyPolicy() {
        return concurrencyPolicy;
    }

    public void setConcurrencyPolicy(ConcurrencyPolicy concurrencyPolicy) {
        this.concurrencyPolicy = concurrencyPolicy;
    }

    public int getMaxConcurrentRuns() {
        return maxConcurrentRuns;
    }

    public void setMaxConcurrentRuns(int maxConcurrentRuns) {
        this.maxConcurrentRuns = maxConcurrentRuns;
    }

    public String getRequiredCapabilities() {
        return requiredCapabilities;
    }

    public void setRequiredCapabilities(String requiredCapabilities) {
        this.requiredCapabilities = requiredCapabilities;
    }

    public String getResourceProfileKey() {
        return resourceProfileKey;
    }

    public void setResourceProfileKey(String resourceProfileKey) {
        this.resourceProfileKey = resourceProfileKey;
    }

    public String getQueueKey() {
        return queueKey;
    }

    public void setQueueKey(String queueKey) {
        this.queueKey = queueKey;
    }

    public String getArtifactPolicy() {
        return artifactPolicy;
    }

    public void setArtifactPolicy(String artifactPolicy) {
        this.artifactPolicy = artifactPolicy;
    }

    public String getSensitiveInputPaths() {
        return sensitiveInputPaths;
    }

    public void setSensitiveInputPaths(String sensitiveInputPaths) {
        this.sensitiveInputPaths = sensitiveInputPaths;
    }

    public boolean isPublished() {
        return published;
    }

    public void setPublished(boolean published) {
        this.published = published;
    }

    public String getCreatedBy() {
        return createdBy;
    }

    public void setCreatedBy(String createdBy) {
        this.createdBy = createdBy;
    }

    public OffsetDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(OffsetDateTime createdAt) {
        this.createdAt = createdAt;
    }
}
