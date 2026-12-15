package com.platform.controlplane.api;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.platform.controlplane.domain.*;
import com.platform.controlplane.domain.state.TaskExecutionStateMachine;
import com.platform.controlplane.domain.state.WorkflowNodeExecutionStateMachine;
import com.platform.controlplane.orchestrator.WorkflowOrchestrator;
import com.platform.controlplane.repository.*;
import com.platform.executionspi.TaskExecutionRequest;
import com.platform.executionspi.ExecutionResult;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.OffsetDateTime;
import java.util.*;
import java.util.stream.Collectors;
import java.security.MessageDigest;
import java.util.Base64;

@RestController
@RequestMapping("/internal/v1")
public class InternalWorkerController {
    private static final Logger log = LoggerFactory.getLogger(InternalWorkerController.class);

    private final WorkerRepository workerRepository;
    private final TaskExecutionRepository taskExecutionRepository;
    private final WorkerExecutionLeaseRepository leaseRepository;
    private final ExecutionLogChunkRepository logChunkRepository;
    private final TaskExecutionStateMachine taskStateMachine;
    private final WorkflowNodeExecutionStateMachine nodeStateMachine;
    private final WorkflowOrchestrator workflowOrchestrator;
    private final ObjectMapper objectMapper;
    private final WorkerUtilizationHistoryRepository workerUtilizationHistoryRepository;

    @Value("${platform.lease.duration-seconds:30}")
    private int leaseDurationSeconds;

    public InternalWorkerController(WorkerRepository workerRepository,
                                    TaskExecutionRepository taskExecutionRepository,
                                    WorkerExecutionLeaseRepository leaseRepository,
                                    ExecutionLogChunkRepository logChunkRepository,
                                    TaskExecutionStateMachine taskStateMachine,
                                    WorkflowNodeExecutionStateMachine nodeStateMachine,
                                    WorkflowOrchestrator workflowOrchestrator,
                                    ObjectMapper objectMapper,
                                    WorkerUtilizationHistoryRepository workerUtilizationHistoryRepository) {
        this.workerRepository = workerRepository;
        this.taskExecutionRepository = taskExecutionRepository;
        this.leaseRepository = leaseRepository;
        this.logChunkRepository = logChunkRepository;
        this.taskStateMachine = taskStateMachine;
        this.nodeStateMachine = nodeStateMachine;
        this.workflowOrchestrator = workflowOrchestrator;
        this.objectMapper = objectMapper;
        this.workerUtilizationHistoryRepository = workerUtilizationHistoryRepository;
    }

    public static class WorkerRegisterDto {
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
        public boolean takeover;
    }

    public static class TaskClaimDto {
        public UUID workerId;
    }

    public static class TaskActionDto {
        public UUID workerId;
        public String leaseToken;
        public int attemptNumber;
    }

    public static class TaskClaimResponseDto {
        public boolean approved;
        public TaskExecutionRequest executionRequest;
        public String leaseToken;
    }

    public static class TaskResultDto {
        public UUID workerId;
        public String leaseToken;
        public int attemptNumber;
        public String handlerName;
        public String status;
        public Integer exitCode;
        public String failureCode;
        public String failureCategory;
        public String failureMessage;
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
        public OffsetDateTime timestamp;
    }

    public static class LogRequestDto {
        public UUID workerId;
        public String leaseToken;
        public int attemptNumber;
        public List<LogChunkDto> logs;
    }

    public static class WorkerHeartbeatDto {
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
    }

    private String hashToken(String token) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(token.getBytes(java.nio.charset.StandardCharsets.UTF_8));
            return Base64.getEncoder().encodeToString(hash);
        } catch (Exception e) {
            throw new RuntimeException("SHA-256 algorithm not found", e);
        }
    }

    private boolean isOwnershipValid(UUID executionId, UUID workerId, String leaseToken, int attemptNumber) {
        if (workerId == null || leaseToken == null) return false;
        Optional<WorkerExecutionLease> leaseOpt = leaseRepository.findByTaskExecutionId(executionId);
        if (leaseOpt.isEmpty()) return false;
        WorkerExecutionLease lease = leaseOpt.get();
        if (!lease.getWorker().getId().equals(workerId)) return false;
        if (lease.getExpiresAt().isBefore(OffsetDateTime.now())) return false;
        if (!lease.getLeaseTokenHash().equals(hashToken(leaseToken))) return false;
        
        Optional<TaskExecution> execOpt = taskExecutionRepository.findById(executionId);
        if (execOpt.isPresent() && execOpt.get().getAttemptNumber() > attemptNumber) {
            return false;
        }
        return true;
    }

    @PostMapping("/workers/register")
    @Transactional
    public ResponseEntity<?> registerWorker(@RequestBody WorkerRegisterDto dto) {
        if (dto.supportedTaskTypes != null) {
            for (String t : dto.supportedTaskTypes) {
                if (t == null || t.isBlank()) {
                    return ResponseEntity.badRequest().body(Map.of("error", "Blank or duplicate capability name"));
                }
            }
            long distinct = dto.supportedTaskTypes.stream().distinct().count();
            if (distinct != dto.supportedTaskTypes.size()) {
                return ResponseEntity.badRequest().body(Map.of("error", "Duplicate capability name"));
            }
        }
        Optional<Worker> existing = workerRepository.findByWorkerKey(dto.workerKey);
        Worker worker;
        if (existing.isPresent()) {
            worker = existing.get();
            
            // Check for simultaneous registration
            if (!dto.takeover) {
                OffsetDateTime timeoutThreshold = OffsetDateTime.now().minusSeconds(30); // 30s timeout matching LostWorkerRecoveryService
                if ((worker.getStatus() == Worker.WorkerStatus.IDLE || 
                     worker.getStatus() == Worker.WorkerStatus.ACTIVE || 
                     worker.getStatus() == Worker.WorkerStatus.FULL) && 
                    worker.getLastHeartbeatAt().isAfter(timeoutThreshold)) {
                    
                    if (!worker.getInstanceName().equals(dto.instanceName)) {
                        log.warn("Rejected registration for worker key {} from instance {} because {} is already active.", dto.workerKey, dto.instanceName, worker.getInstanceName());
                        return ResponseEntity.status(org.springframework.http.HttpStatus.CONFLICT).body(Map.of("error", "Worker key already active"));
                    }
                }
            }
            
            worker.setInstanceName(dto.instanceName);
            worker.setHostName(dto.hostName);
            worker.setStatus(Worker.WorkerStatus.IDLE);
            worker.setLastHeartbeatAt(OffsetDateTime.now());
        } else {
            worker = new Worker(dto.workerKey, dto.instanceName, dto.hostName, dto.workerVersion, dto.maxConcurrency);
        }

        try {
            if (dto.resourceClass != null) {
                if (dto.labels == null) dto.labels = new java.util.HashMap<>();
                dto.labels.put("resourceClass", dto.resourceClass);
            }
            if (dto.queueGroups != null) {
                if (dto.capabilities == null) dto.capabilities = new java.util.HashMap<>();
                dto.capabilities.put("_queueGroups", String.join(",", dto.queueGroups));
            }
            worker.setSupportedTaskTypes(objectMapper.writeValueAsString(dto.supportedTaskTypes));
            worker.setCapabilities(objectMapper.writeValueAsString(dto.capabilities));
            worker.setLabels(objectMapper.writeValueAsString(dto.labels));
        } catch (Exception e) {
            log.error("Failed to serialize worker capacities: {}", e.getMessage());
        }

        Worker saved = workerRepository.save(worker);
        Map<String, UUID> response = Map.of("id", saved.getId());
        return ResponseEntity.ok(response);
    }

    @PostMapping("/workers/{workerId}/heartbeat")
    @Transactional
    public ResponseEntity<?> sendHeartbeat(@PathVariable UUID workerId, @RequestBody(required = false) WorkerHeartbeatDto dto) {
        Optional<Worker> workerOpt = workerRepository.findById(workerId);
        if (workerOpt.isEmpty()) {
            return ResponseEntity.ok(Map.of("status", "OFFLINE"));
        }
        Worker worker = workerOpt.get();
        worker.setLastHeartbeatAt(OffsetDateTime.now());
        if (worker.getStatus() == Worker.WorkerStatus.OFFLINE) {
            worker.setStatus(Worker.WorkerStatus.IDLE);
        }
        if (dto != null) {
            worker.setMaxConcurrency(dto.maxConcurrency);
            worker.setActiveExecutionCount(dto.activeTaskCount);
            if (dto.workerStatus != null) {
                try {
                    worker.setStatus(Worker.WorkerStatus.valueOf(dto.workerStatus));
                } catch (IllegalArgumentException e) {}
            }
            try {
                if (dto.supportedTaskTypes != null) worker.setSupportedTaskTypes(objectMapper.writeValueAsString(dto.supportedTaskTypes));
                Map<String, Object> caps = new java.util.HashMap<>();
                if (worker.getCapabilities() != null) {
                    try {
                        caps = objectMapper.readValue(worker.getCapabilities(), new TypeReference<Map<String, Object>>() {});
                    } catch (Exception e) {}
                }
                if (dto.handlerVersions != null) caps.put("handlerVersions", dto.handlerVersions);
                if (dto.tenantScope != null) caps.put("tenantScope", dto.tenantScope);
                if (dto.namespaceScope != null) caps.put("namespaceScope", dto.namespaceScope);
                caps.put("availableCapacity", dto.availableCapacity);
                worker.setCapabilities(objectMapper.writeValueAsString(caps));
            } catch (Exception e) {}
        }
        Worker saved = workerRepository.save(worker);
        
        if (dto != null) {
            WorkerUtilizationHistory history = new WorkerUtilizationHistory(
                saved.getId(),
                saved.getStatus().name(),
                saved.getMaxConcurrency(),
                saved.getActiveExecutionCount(),
                dto.availableCapacity,
                OffsetDateTime.now()
            );
            workerUtilizationHistoryRepository.save(history);
        }

        return ResponseEntity.ok(Map.of("status", saved.getStatus().name()));
    }

    @PostMapping("/task-executions/{executionId}/claim")
    @Transactional
    public ResponseEntity<TaskClaimResponseDto> claimTask(@PathVariable UUID executionId,
                                                           @RequestBody TaskClaimDto dto) {
        TaskClaimResponseDto response = new TaskClaimResponseDto();
        Optional<TaskExecution> execOpt = taskExecutionRepository.findById(executionId);
        if (execOpt.isEmpty()) {
            response.approved = false;
            return ResponseEntity.ok(response);
        }

        TaskExecution exec = execOpt.get();
        if (exec.getStatus() != TaskExecution.TaskStatus.CREATED &&
            exec.getStatus() != TaskExecution.TaskStatus.QUEUED &&
            exec.getStatus() != TaskExecution.TaskStatus.DISPATCH_PENDING &&
            exec.getStatus() != TaskExecution.TaskStatus.DISPATCHED) {
            
            response.approved = false;
            return ResponseEntity.ok(response);
        }

        Optional<Worker> workerOpt = workerRepository.findById(dto.workerId);
        if (workerOpt.isEmpty()) {
            response.approved = false;
            return ResponseEntity.ok(response);
        }
        Worker worker = workerOpt.get();

        // Check capacity
        if (worker.getStatus() == Worker.WorkerStatus.FULL || worker.getStatus() == Worker.WorkerStatus.DRAINING || worker.getStatus() == Worker.WorkerStatus.OFFLINE) {
            log.warn("Worker {} attempted to claim task {} but its status is {}.", worker.getId(), executionId, worker.getStatus());
            response.approved = false;
            return ResponseEntity.ok(response);
        }

        // Check capabilities
        try {
            if (worker.getSupportedTaskTypes() != null) {
                List<String> supported = objectMapper.readValue(worker.getSupportedTaskTypes(), new TypeReference<List<String>>(){});
                if (!supported.contains(exec.getTaskVersion().getTaskDefinition().getTaskKey())) {
                    log.warn("Worker {} attempted to claim task {}, but it is not in its supported task types.", worker.getId(), exec.getTaskVersion().getTaskDefinition().getTaskKey());
                    response.approved = false;
                    return ResponseEntity.ok(response);
                }
            }

            // Check required capabilities
            String reqCapsStr = exec.getTaskVersion().getRequiredCapabilities();
            if (reqCapsStr != null && !reqCapsStr.isBlank()) {
                Map<String, String> required = objectMapper.readValue(reqCapsStr, new TypeReference<Map<String, String>>(){});
                Map<String, String> workerCaps = new HashMap<>();
                if (worker.getCapabilities() != null && !worker.getCapabilities().isBlank()) {
                    workerCaps = objectMapper.readValue(worker.getCapabilities(), new TypeReference<Map<String, String>>(){});
                }
                
                for (Map.Entry<String, String> req : required.entrySet()) {
                    String workerVal = workerCaps.get(req.getKey());
                    if (workerVal == null || !workerVal.equals(req.getValue())) {
                        log.warn("Worker {} attempted to claim task {}, but is missing required capability {}={} (has {})", 
                                 worker.getId(), executionId, req.getKey(), req.getValue(), workerVal);
                        response.approved = false;
                        return ResponseEntity.ok(response);
                    }
                }
            }
        } catch (Exception e) {
            log.error("Failed to parse capabilities during task claim: {}", e.getMessage());
        }

        // Check if lease exists or execution is claimed already
        Optional<WorkerExecutionLease> existingLease = leaseRepository.findByTaskExecutionId(executionId);
        if (existingLease.isPresent()) {
            response.approved = false;
            return ResponseEntity.ok(response);
        }

        // Setup lease
        String leaseToken = UUID.randomUUID().toString();
        String leaseTokenHash = hashToken(leaseToken);
        WorkerExecutionLease lease = new WorkerExecutionLease(executionId, worker, leaseTokenHash, leaseDurationSeconds);
        leaseRepository.save(lease);

        // Update task execution status
        exec.setWorkerId(dto.workerId);
        exec.setLeaseTokenHash(leaseTokenHash);
        exec.setLeaseExpiresAt(OffsetDateTime.now().plusSeconds(leaseDurationSeconds));
        taskStateMachine.transitionTo(exec, TaskExecution.TaskStatus.CLAIMED, "SYSTEM", worker.getWorkerKey(), "Worker Claim Task", "Task claimed by worker instance " + worker.getInstanceName());

        // Increment active execution count on the control plane side
        worker.setActiveExecutionCount(worker.getActiveExecutionCount() + 1);
        if (worker.getActiveExecutionCount() >= worker.getMaxConcurrency()) {
            worker.setStatus(Worker.WorkerStatus.FULL);
        } else if (worker.getStatus() == Worker.WorkerStatus.IDLE) {
            worker.setStatus(Worker.WorkerStatus.ACTIVE);
        }
        workerRepository.save(worker);

        if (exec.getWorkflowNodeExecution() != null) {
            WorkflowNodeExecution nodeExec = exec.getWorkflowNodeExecution();
            nodeExec.setWorkerId(dto.workerId.toString());
            nodeExec.setTaskExecutionId(exec.getId());
            nodeExec.setLeaseTokenHash(leaseTokenHash);
            // transition to RUNNING immediately upon claim
            nodeStateMachine.transitionTo(nodeExec, WorkflowNodeExecution.NodeStatus.RUNNING, "SYSTEM", "worker", "Task Execution Claimed", null);
        }

        // Prepare TaskExecutionRequest
        TaskDefinitionVersion ver = exec.getTaskVersion();
        TaskExecutionRequest req = new TaskExecutionRequest();
        req.setExecutionId(exec.getId());
        req.setTaskKey(ver.getTaskDefinition().getTaskKey());
        req.setVersionNumber(ver.getVersionNumber());
        req.setHandlerKey(ver.getHandlerKey());
        req.setInputPayload(exec.getInputPayload());
        req.setTimeoutSeconds(exec.getTimeoutSeconds());
        req.setAttemptNumber(exec.getAttemptNumber());
        
        req.setBusinessReferenceId(exec.getBusinessReferenceId());
        req.setBusinessReferenceType(exec.getBusinessReferenceType());
        req.setCustomerId(exec.getCustomerId());
        req.setSessionId(exec.getSessionId());
        req.setOrderId(exec.getOrderId());
        req.setPackageId(exec.getPackageId());
        req.setShippingLabelId(exec.getShippingLabelId());
        req.setTrackingId(exec.getTrackingId());
        req.setSourceApplication(exec.getSourceApplication());

        try {
            if (ver.getCommandTemplate() != null) {
                req.setCommandTemplate(objectMapper.readValue(ver.getCommandTemplate(), new TypeReference<List<String>>() {}));
            }
            if (ver.getRequiredCapabilities() != null) {
                req.setRequiredCapabilities(objectMapper.readValue(ver.getRequiredCapabilities(), new TypeReference<Map<String, String>>() {}));
            }
        } catch (Exception e) {
            log.error("Failed to deserialize task template options: {}", e.getMessage());
        }

        response.approved = true;
        response.executionRequest = req;
        response.leaseToken = leaseToken;
        return ResponseEntity.ok(response);
    }

    @PostMapping("/task-executions/{executionId}/started")
    @Transactional
    public ResponseEntity<Void> reportStarted(@PathVariable UUID executionId, @RequestBody TaskActionDto dto) {
        if (!isOwnershipValid(executionId, dto.workerId, dto.leaseToken, dto.attemptNumber)) {
            return ResponseEntity.status(org.springframework.http.HttpStatus.CONFLICT).build();
        }

        Optional<TaskExecution> execOpt = taskExecutionRepository.findById(executionId);
        if (execOpt.isPresent()) {
            TaskExecution exec = execOpt.get();
            if (exec.getStatus() != TaskExecution.TaskStatus.RUNNING) {
                exec.setStartedAt(OffsetDateTime.now());
                taskStateMachine.transitionTo(exec, TaskExecution.TaskStatus.RUNNING, "SYSTEM", 
                        exec.getWorkerId() != null ? exec.getWorkerId().toString() : "worker", 
                        "Task Execution Started", null);
            }
        }
        return ResponseEntity.ok().build();
    }

    @PostMapping("/task-executions/{executionId}/lease/renew")
    @Transactional
    public ResponseEntity<Void> renewLease(@PathVariable UUID executionId,
                                           @RequestBody TaskActionDto dto) {
        if (!isOwnershipValid(executionId, dto.workerId, dto.leaseToken, dto.attemptNumber)) {
            return ResponseEntity.status(org.springframework.http.HttpStatus.CONFLICT).build();
        }
        
        Optional<WorkerExecutionLease> leaseOpt = leaseRepository.findByTaskExecutionId(executionId);
        if (leaseOpt.isPresent()) {
            WorkerExecutionLease lease = leaseOpt.get();
            OffsetDateTime newExpiry = OffsetDateTime.now().plusSeconds(leaseDurationSeconds);
            lease.setExpiresAt(newExpiry);
            lease.setRenewedAt(OffsetDateTime.now());
            leaseRepository.save(lease);

            Optional<TaskExecution> execOpt = taskExecutionRepository.findById(executionId);
            if (execOpt.isPresent()) {
                TaskExecution exec = execOpt.get();
                if (exec.getStatus() == TaskExecution.TaskStatus.CANCEL_REQUESTED || exec.getStatus() == TaskExecution.TaskStatus.CANCELLED) {
                    return ResponseEntity.status(org.springframework.http.HttpStatus.CONFLICT).build();
                }
                exec.setLeaseExpiresAt(newExpiry);
                exec.setLastHeartbeatAt(OffsetDateTime.now());
                taskExecutionRepository.save(exec);
            }
        }
        return ResponseEntity.ok().build();
    }

    @PostMapping("/task-executions/{executionId}/logs")
    @Transactional
    public ResponseEntity<Void> sendLogs(@PathVariable UUID executionId,
                                         @RequestBody LogRequestDto dto) {
        if (!isOwnershipValid(executionId, dto.workerId, dto.leaseToken, dto.attemptNumber)) {
            return ResponseEntity.status(org.springframework.http.HttpStatus.CONFLICT).build();
        }
        
        Optional<TaskExecution> execOpt = taskExecutionRepository.findById(executionId);
        if (execOpt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        TaskExecution exec = execOpt.get();

        List<ExecutionLogChunk> chunks = dto.logs.stream().map(logDto -> {
            ExecutionLogChunk chunk = new ExecutionLogChunk();
            chunk.setTaskExecution(exec);
            if (exec.getWorkflowExecution() != null) {
                chunk.setWorkflowExecutionId(exec.getWorkflowExecution().getId());
            }
            if (exec.getWorkflowNodeExecution() != null) {
                chunk.setNodeExecutionId(exec.getWorkflowNodeExecution().getId());
            }
            chunk.setWorkerId(dto.workerId);
            chunk.setAttemptNumber(dto.attemptNumber);
            chunk.setSequenceNumber(logDto.sequenceNumber);
            chunk.setStream(ExecutionLogChunk.LogStream.valueOf(logDto.stream.toUpperCase()));
            chunk.setContent(logDto.content);
            chunk.setLogLevel(logDto.logLevel);
            chunk.setCorrelationId(logDto.correlationId);
            if (logDto.timestamp != null) {
                chunk.setCreatedAt(logDto.timestamp);
            }
            return chunk;
        }).collect(Collectors.toList());

        logChunkRepository.saveAll(chunks);
        return ResponseEntity.ok().build();
    }

    @PostMapping("/task-executions/{executionId}/completed")
    @Transactional
    public ResponseEntity<Void> reportCompleted(@PathVariable UUID executionId,
                                                @RequestBody TaskResultDto dto) {
        Optional<TaskExecution> execOpt = taskExecutionRepository.findById(executionId);
        if (execOpt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }

        TaskExecution exec = execOpt.get();

        // 4 & 5. Reject Duplicate Completion and Stale Attempts
        if (exec.getStatus() == TaskExecution.TaskStatus.SUCCEEDED ||
            exec.getStatus() == TaskExecution.TaskStatus.FAILED ||
            exec.getStatus() == TaskExecution.TaskStatus.CANCELLED) {
            
            if (exec.getAttemptNumber() > dto.attemptNumber) {
                // Stale attempt
                log.warn("Rejected stale attempt completion for task {}", executionId);
                return ResponseEntity.status(org.springframework.http.HttpStatus.CONFLICT).build();
            }
            if (exec.getAttemptNumber() == dto.attemptNumber) {
                // Duplicate completion for same attempt (Idempotent check)
                try {
                    String incomingData = dto.resultData != null ? objectMapper.writeValueAsString(dto.resultData) : null;
                    if (Objects.equals(exec.getResultSummary(), incomingData) &&
                        Objects.equals(exec.getFailureCode(), dto.failureCode)) {
                        log.info("Idempotent duplicate completion for task {}", executionId);
                        return ResponseEntity.ok().build();
                    } else {
                        log.warn("Conflicting duplicate completion for task {}", executionId);
                        return ResponseEntity.status(org.springframework.http.HttpStatus.CONFLICT).build();
                    }
                } catch (Exception e) {
                    return ResponseEntity.status(org.springframework.http.HttpStatus.CONFLICT).build();
                }
            }
        }

        if (!isOwnershipValid(executionId, dto.workerId, dto.leaseToken, dto.attemptNumber)) {
            return ResponseEntity.status(org.springframework.http.HttpStatus.CONFLICT).build();
        }

        // Release worker capacity
        Optional<Worker> workerOpt = workerRepository.findById(dto.workerId);
        if (workerOpt.isPresent()) {
            Worker worker = workerOpt.get();
            worker.setActiveExecutionCount(Math.max(0, worker.getActiveExecutionCount() - 1));
            workerRepository.save(worker);
        }

        // Remove lease
        leaseRepository.deleteById(executionId);

        // Update task execution details
        exec.setExitCode(dto.exitCode);
        exec.setFailureMessage(dto.failureMessage);
        
        if (dto.failureCode != null) {
            exec.setFailureCode(dto.failureCode);
        }
        if (dto.failureCategory != null) {
            exec.setFailureCategory(dto.failureCategory);
        }
        if (dto.retryable != null) {
            exec.setRetryable(dto.retryable);
        }
        
        if (dto.failureMessage != null || dto.failureCode != null) {
            exec.setFailureType(TaskExecution.FailureType.TASK);
        }
        try {
            if (dto.resultData != null) {
                exec.setResultSummary(objectMapper.writeValueAsString(dto.resultData));
            }
        } catch (Exception e) {
            log.error("Failed to serialize resultData: {}", e.getMessage());
        }

        TaskExecution.TaskStatus targetStatus = TaskExecution.TaskStatus.valueOf(dto.status);
        exec.setFinishedAt(OffsetDateTime.now());
        
        taskStateMachine.transitionTo(exec, targetStatus, "SYSTEM",
                exec.getWorkerId() != null ? exec.getWorkerId().toString() : "worker",
                "Task Completed", dto.failureMessage);

        // Advance the workflow DAG if this task belongs to a workflow execution
        if (exec.getWorkflowExecution() != null) {
            log.info("Task {} completed or failed. Notifying workflow orchestrator for workflow {}.",
                    executionId, exec.getWorkflowExecution().getId());
            workflowOrchestrator.handleTaskCompleted(executionId);
        }

        return ResponseEntity.ok().build();
    }

    @PostMapping("/task-executions/{executionId}/cancel-acknowledge")
    @Transactional
    public ResponseEntity<Void> acknowledgeCancellation(@PathVariable UUID executionId,
                                                        @RequestBody TaskActionDto dto) {
        if (!isOwnershipValid(executionId, dto.workerId, dto.leaseToken, dto.attemptNumber)) {
            return ResponseEntity.status(org.springframework.http.HttpStatus.CONFLICT).build();
        }

        Optional<TaskExecution> execOpt = taskExecutionRepository.findById(executionId);
        if (execOpt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        TaskExecution exec = execOpt.get();
        
        // Release worker capacity
        Optional<Worker> workerOpt = workerRepository.findById(dto.workerId);
        if (workerOpt.isPresent()) {
            Worker worker = workerOpt.get();
            worker.setActiveExecutionCount(Math.max(0, worker.getActiveExecutionCount() - 1));
            workerRepository.save(worker);
        }

        leaseRepository.deleteById(executionId);
        exec.setFinishedAt(OffsetDateTime.now());
        taskStateMachine.transitionTo(exec, TaskExecution.TaskStatus.CANCELLED, "SYSTEM", "worker", "Worker Acknowledged Cancellation", null);

        if (exec.getWorkflowExecution() != null) {
            workflowOrchestrator.handleTaskCompleted(executionId);
        }
        
        return ResponseEntity.ok().build();
    }
}
