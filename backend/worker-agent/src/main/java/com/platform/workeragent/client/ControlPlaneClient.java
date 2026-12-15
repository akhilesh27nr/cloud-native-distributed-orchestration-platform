package com.platform.workeragent.client;

import com.platform.executionspi.TaskExecutionRequest;
import com.platform.executionspi.ExecutionResult;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.web.client.RestTemplateBuilder;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestTemplate;

import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Component
public class ControlPlaneClient {
    private static final Logger log = LoggerFactory.getLogger(ControlPlaneClient.class);

    private final RestTemplate restTemplate;

    public ControlPlaneClient(@Value("${platform.control-plane.url}") String baseUrl,
                              RestTemplateBuilder builder,
                              TokenProvider tokenProvider) {
        this.restTemplate = builder
                .rootUri(baseUrl)
                .setConnectTimeout(Duration.ofSeconds(5))
                .setReadTimeout(Duration.ofSeconds(10))
                .additionalInterceptors((request, body, execution) -> {
                    String correlationId = org.slf4j.MDC.get("correlationId");
                    if (correlationId != null) {
                        request.getHeaders().add("X-Correlation-ID", correlationId);
                    }
                    try {
                        String token = tokenProvider.getToken();
                        if (token != null) {
                            request.getHeaders().add("Authorization", "Bearer " + token);
                        }
                    } catch (Exception e) {
                        log.warn("Failed to attach JWT token to request: {}", e.getMessage());
                    }
                    return execution.execute(request, body);
                })
                .build();
    }

    public static class WorkerRegisterRequest {
        public String workerKey;
        public String instanceName;
        public String hostName;
        public String workerVersion;
        public List<String> supportedTaskTypes;
        public Map<String, String> capabilities;
        public Map<String, String> labels;
        public String resourceClass;
        public List<String> queueGroups;
        public int maxConcurrency;
    }

    public static class WorkerRegisterResponse {
        public UUID id;
    }

    public static class WorkerHeartbeatRequest {
        public UUID workerId;
        public String workerVersion;
        public List<String> supportedTaskTypes;
        public Map<String, String> handlerVersions;
        public int maxConcurrency;
        public int activeTaskCount;
        public int availableCapacity;
        public String workerStatus;
        public String tenantScope;
        public String namespaceScope;
        public Map<String, Object> metrics;
    }

    public static class TaskClaimRequest {
        public UUID workerId;
    }

    public static class TaskActionRequest {
        public UUID workerId;
        public String leaseToken;
        public int attemptNumber;
    }

    public static class TaskClaimResponse {
        public boolean approved;
        public TaskExecutionRequest executionRequest;
        public String leaseToken;
    }

    public static class TaskResultReport {
        public UUID workerId;
        public String leaseToken;
        public int attemptNumber;
        public String handlerName;
        public String status; // SUCCEEDED, FAILED, CANCELLED, TIMED_OUT
        public Integer exitCode;
        public String failureMessage;
        public String failureCode;
        public String failureCategory;
        public Boolean retryable;
        public Map<String, String> resultData;
        public List<String> artifactPaths;
    }

    public static class LogChunkDto {
        public long sequenceNumber;
        public String stream;
        public String content;
        public String logLevel;
        public String correlationId;
        public java.time.OffsetDateTime timestamp;
    }

    public static class LogRequestDto {
        public UUID workerId;
        public String leaseToken;
        public int attemptNumber;
        public List<LogChunkDto> logs;
    }

    public UUID registerWorker(WorkerRegisterRequest request) {
        log.info("Registering worker with key: {}", request.workerKey);
        ResponseEntity<WorkerRegisterResponse> response = restTemplate.postForEntity(
                "/internal/v1/workers/register",
                request,
                WorkerRegisterResponse.class
        );
        return response.getBody().id;
    }

    public String sendHeartbeat(UUID workerId, WorkerHeartbeatRequest request) {
        ResponseEntity<Map> response = restTemplate.postForEntity(
                "/internal/v1/workers/" + workerId + "/heartbeat",
                request,
                Map.class
        );
        return (String) response.getBody().get("status");
    }

    public TaskClaimResponse claimTask(UUID executionId, TaskClaimRequest request) {
        ResponseEntity<TaskClaimResponse> response = restTemplate.postForEntity(
                "/internal/v1/task-executions/" + executionId + "/claim",
                request,
                TaskClaimResponse.class
        );
        return response.getBody();
    }

    public void reportStarted(UUID executionId, TaskActionRequest request) {
        restTemplate.postForEntity(
                "/internal/v1/task-executions/" + executionId + "/started",
                request,
                Void.class
        );
    }

    public void renewLease(UUID executionId, TaskActionRequest request) {
        restTemplate.postForEntity(
                "/internal/v1/task-executions/" + executionId + "/lease/renew",
                request,
                Void.class
        );
    }

    public void cancelAcknowledge(UUID executionId, TaskActionRequest request) {
        restTemplate.postForEntity(
                "/internal/v1/task-executions/" + executionId + "/cancel-acknowledge",
                request,
                Void.class
        );
    }

    public void reportCompleted(UUID executionId, TaskResultReport report) {
        restTemplate.postForEntity(
                "/internal/v1/task-executions/" + executionId + "/completed",
                report,
                Void.class
        );
    }

    public void sendLogs(UUID executionId, LogRequestDto request) {
        restTemplate.postForEntity(
                "/internal/v1/task-executions/" + executionId + "/logs",
                request,
                Void.class
        );
    }

    public void trackEvent(Map<String, Object> eventPayload) {
        restTemplate.postForEntity(
                "/internal/v1/events/track",
                eventPayload,
                Void.class
        );
    }
}
