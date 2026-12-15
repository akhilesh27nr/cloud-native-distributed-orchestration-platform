package com.platform.workeragent.service;

import com.rabbitmq.client.Channel;
import com.platform.executionspi.ExecutionHandle;
import com.platform.executionspi.ExecutionResult;
import com.platform.executionspi.ExecutionStatus;
import com.platform.executionspi.TaskExecutionRequest;
import com.platform.workeragent.client.ControlPlaneClient;
import com.platform.workeragent.client.ControlPlaneClient.TaskClaimRequest;
import com.platform.workeragent.client.ControlPlaneClient.TaskClaimResponse;
import com.platform.workeragent.client.ControlPlaneClient.TaskResultReport;
import com.platform.workeragent.client.ControlPlaneClient.LogChunkDto;
import com.platform.workeragent.providers.InProcessTaskExecutionProvider;
import com.platform.workeragent.providers.LocalProcessTaskExecutionProvider;
import com.platform.eventcontracts.TaskDispatchMessage;
import com.platform.eventcontracts.EventEnvelope;
import com.platform.workeragent.domain.ProcessedMessage;
import com.platform.workeragent.repository.ProcessedMessageRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.amqp.support.AmqpHeaders;
import org.springframework.messaging.handler.annotation.Header;
import org.springframework.stereotype.Service;

import java.security.MessageDigest;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.*;

@Service
public class WorkerExecutionManager {
    private static final Logger log = LoggerFactory.getLogger(WorkerExecutionManager.class);

    private final WorkerRegistrationService registrationService;
    private final ControlPlaneClient controlPlaneClient;
    private final InProcessTaskExecutionProvider inProcessProvider;
    private final LocalProcessTaskExecutionProvider localProcessProvider;
    private final TaskLogBufferService logBufferService;
    private final DurableRetryService retryService;
    private final ThreadPoolExecutor criticalWorkerBusinessExecutor;
    private final ThreadPoolExecutor nonCriticalWorkerBusinessExecutor;
    private final ProcessedMessageRepository processedMessageRepository;

    private final ScheduledExecutorService leaseRenewalScheduler = Executors.newScheduledThreadPool(2);
    private final Map<UUID, ScheduledFuture<?>> activeLeases = new ConcurrentHashMap<>();

    public WorkerExecutionManager(WorkerRegistrationService registrationService,
                                  ControlPlaneClient controlPlaneClient,
                                  InProcessTaskExecutionProvider inProcessProvider,
                                  LocalProcessTaskExecutionProvider localProcessProvider,
                                  TaskLogBufferService logBufferService,
                                  DurableRetryService retryService,
                                  ProcessedMessageRepository processedMessageRepository,
                                  @org.springframework.beans.factory.annotation.Qualifier("criticalWorkerBusinessExecutor") ThreadPoolExecutor criticalWorkerBusinessExecutor,
                                  @org.springframework.beans.factory.annotation.Qualifier("nonCriticalWorkerBusinessExecutor") ThreadPoolExecutor nonCriticalWorkerBusinessExecutor) {
        this.registrationService = registrationService;
        this.controlPlaneClient = controlPlaneClient;
        this.inProcessProvider = inProcessProvider;
        this.localProcessProvider = localProcessProvider;
        this.logBufferService = logBufferService;
        this.retryService = retryService;
        this.processedMessageRepository = processedMessageRepository;
        this.criticalWorkerBusinessExecutor = criticalWorkerBusinessExecutor;
        this.nonCriticalWorkerBusinessExecutor = nonCriticalWorkerBusinessExecutor;
    }

    @RabbitListener(queues = "#{shardedQueues}")
    public void onTaskDispatched(EventEnvelope<TaskDispatchMessage> envelope,
                                 Channel channel,
                                 @Header(AmqpHeaders.DELIVERY_TAG) long deliveryTag,
                                 @Header(required = false, name = "X-Correlation-ID") String correlationId,
                                 @Header(required = false, name = "X-Trace-ID") String traceId) {
        
        // Canonical Correlation ID: fall back to envelope correlationId
        if (correlationId == null) correlationId = envelope.getCorrelationId();
        if (traceId == null) traceId = UUID.randomUUID().toString(); // Fallback if missing
        
        if (correlationId != null) {
            org.slf4j.MDC.put("correlationId", correlationId);
        }
        if (traceId != null) {
            org.slf4j.MDC.put("traceId", traceId);
        }
        try {
            if (!"1.0".equals(envelope.getSchemaVersion())) {
                log.error("Unsupported schema version: {}. Rejecting to DLQ.", envelope.getSchemaVersion());
                try {
                    channel.basicNack(deliveryTag, false, false);
                } catch (Exception e) {
                    log.error("Failed to basicNack message: {}", e.getMessage());
                }
                return;
            }

            TaskDispatchMessage message = envelope.getPayload();
            UUID executionId = message.getExecutionId();
            String messageId = envelope.getEventId();
            
            log.info("Received task dispatch message for execution: {}, eventId: {}", executionId, messageId);
            
            // Deduplication Check via atomic insert
            if (messageId != null) {
                try {
                    ProcessedMessage pm = new ProcessedMessage();
                    pm.setMessageId(messageId);
                    pm.setConsumerName("WorkerAgent");
                    pm.setTenantId(message.getTenantId() != null ? message.getTenantId().toString() : "system");
                    pm.setStatus("PROCESSED");
                    pm.setProcessedAt(java.time.OffsetDateTime.now());
                    pm.setExpiresAt(java.time.OffsetDateTime.now().plusDays(7));
                    processedMessageRepository.saveAndFlush(pm);
                } catch (org.springframework.dao.DataIntegrityViolationException e) {
                    log.info("Message {} was already processed. Acknowledging and skipping.", messageId);
                    try {
                        channel.basicAck(deliveryTag, false);
                    } catch (Exception ex) {
                        log.error("Failed to basicAck message: {}", ex.getMessage());
                    }
                    return;
                }
            }
            
            if (!registrationService.isRegistered()) {
                log.warn("Worker not registered yet. Rejecting message to re-queue.");
                if (messageId != null) try { processedMessageRepository.deleteByMessageIdAndConsumerName(messageId, "WorkerAgent"); } catch(Exception ignored){}
                try {
                    channel.basicNack(deliveryTag, false, true);
                } catch (Exception e) {
                    log.error("Failed to basicNack message: {}", e.getMessage());
                }
                return;
            }

            if (registrationService.isDraining()) {
                log.info("Worker is in DRAINING status. Rejecting message to re-queue.");
                if (messageId != null) try { processedMessageRepository.deleteByMessageIdAndConsumerName(messageId, "WorkerAgent"); } catch(Exception ignored){}
                try {
                    channel.basicNack(deliveryTag, false, true);
                } catch (Exception e) {
                    log.error("Failed to basicNack message: {}", e.getMessage());
                }
                return;
            }

            if (registrationService.getActiveTaskCount() + registrationService.getAcceptedPendingCount() >= registrationService.getMaxConcurrency()) {
                log.warn("Worker capacity full. Rejecting message to re-queue.");
                if (messageId != null) try { processedMessageRepository.deleteByMessageIdAndConsumerName(messageId, "WorkerAgent"); } catch(Exception ignored){}
                try {
                    channel.basicNack(deliveryTag, false, true);
                } catch (Exception e) {
                    log.error("Failed to basicNack message: {}", e.getMessage());
                }
                return;
            }

            registrationService.incrementAcceptedPending();

            // Call claim endpoint
            TaskClaimRequest claimReq = new TaskClaimRequest();
            claimReq.workerId = registrationService.getWorkerId();

            try {
                TaskClaimResponse claimResp = controlPlaneClient.claimTask(executionId, claimReq);
                if (!claimResp.approved) {
                    registrationService.decrementAcceptedPending();
                    log.warn("Task execution {} claim rejected by Control Plane. Nacking message to DLQ.", executionId);
                    // It's rejected by CP, meaning we shouldn't requeue it. Keep the deduplication record so we don't try again.
                    channel.basicNack(deliveryTag, false, false);
                    return;
                }

                log.info("Task execution {} claimed successfully. Starting execution.", executionId);

                registrationService.decrementAcceptedPending();
                registrationService.incrementActiveTasks();

                // Execute task in background thread
                TaskExecutionRequest taskReq = claimResp.executionRequest;
                String finalCorrelationId = org.slf4j.MDC.get("correlationId");
                String finalTraceId = org.slf4j.MDC.get("traceId");
                // Determine priority and select executor
                boolean isNonCritical = taskReq.getHandlerKey() != null && taskReq.getHandlerKey().contains("analytics");
                ThreadPoolExecutor selectedExecutor = isNonCritical ? nonCriticalWorkerBusinessExecutor : criticalWorkerBusinessExecutor;

                try {
                    selectedExecutor.execute(() -> {
                        if (finalCorrelationId != null) {
                            org.slf4j.MDC.put("correlationId", finalCorrelationId);
                        }
                        if (finalTraceId != null) {
                            org.slf4j.MDC.put("traceId", finalTraceId);
                        }
                        try {
                            executeTask(executionId, taskReq, claimResp.leaseToken);
                        } finally {
                            org.slf4j.MDC.remove("correlationId");
                            org.slf4j.MDC.remove("traceId");
                        }
                    });
                    
                    // Acknowledge RabbitMQ message ONLY AFTER successful submission to the business executor
                    try {
                        channel.basicAck(deliveryTag, false);
                    } catch (Exception e) {
                        log.error("Failed to basicAck message: {}", e.getMessage());
                    }
                    
                } catch (RejectedExecutionException rex) {
                    log.error("Executor rejected task execution {}: {}", executionId, rex.getMessage());
                    // Task was claimed but we can't run it. Report it as failed so it can be retried properly.
                    // We will ACK the message because CP will queue a new message if retryable.
                    try {
                        channel.basicAck(deliveryTag, false);
                    } catch (Exception e) {
                        log.error("Failed to basicAck message on rejection: {}", e.getMessage());
                    }
                    TaskResultReport report = new TaskResultReport();
                    report.workerId = registrationService.getWorkerId();
                    report.leaseToken = claimResp.leaseToken;
                    report.attemptNumber = taskReq.getAttemptNumber();
                    report.status = "FAILED";
                    report.failureMessage = "Worker executor rejected task (capacity full).";
                    report.failureCode = "WORKER_REJECTED";
                    report.failureCategory = "INFRASTRUCTURE";
                    report.retryable = true;
                    try {
                        retryService.submitReport(executionId, report);
                    } catch (Exception e) {
                        log.error("Failed to submit rejection report for {}: {}", executionId, e.getMessage());
                    }
                }

            } catch (Exception e) {
                registrationService.decrementAcceptedPending();
                log.error("Error during claim process for task execution {}: {}", message.getExecutionId(), e.getMessage());
                if (messageId != null) try { processedMessageRepository.deleteByMessageIdAndConsumerName(messageId, "WorkerAgent"); } catch(Exception ignored){}
                try {
                    // Re-queue so another worker (or this worker later) can claim
                    channel.basicNack(deliveryTag, false, true);
                } catch (Exception nackEx) {
                    log.error("Failed to nack task: {}", nackEx.getMessage());
                }
            }
        } finally {
            org.slf4j.MDC.remove("correlationId");
            org.slf4j.MDC.remove("traceId");
        }
    }

    private void executeTask(UUID executionId, TaskExecutionRequest request, String leaseToken) {
        // 1. Report started
        try {
            ControlPlaneClient.TaskActionRequest startReq = new ControlPlaneClient.TaskActionRequest();
            startReq.workerId = registrationService.getWorkerId();
            startReq.leaseToken = leaseToken;
            startReq.attemptNumber = request.getAttemptNumber();
            controlPlaneClient.reportStarted(executionId, startReq);
            emitWorkerEvent("WORKER_TASK_STARTED", executionId, registrationService.getWorkerId().toString());
        } catch (Exception e) {
            log.error("Failed to report task started to Control Plane: {}", e.getMessage());
        }

        // 2. Setup scheduled lease renewal (every 10 seconds)
        final ExecutionHandle[] handleHolder = new ExecutionHandle[1];
        final boolean isLocalProcess = request.getCommandTemplate() != null && !request.getCommandTemplate().isEmpty();

        ScheduledFuture<?> leaseFuture = leaseRenewalScheduler.scheduleAtFixedRate(() -> {
            try {
                log.debug("Renewing lease for execution: {}", executionId);
                ControlPlaneClient.TaskActionRequest renewal = new ControlPlaneClient.TaskActionRequest();
                renewal.workerId = registrationService.getWorkerId();
                renewal.leaseToken = leaseToken;
                renewal.attemptNumber = request.getAttemptNumber();
                controlPlaneClient.renewLease(executionId, renewal);
            } catch (org.springframework.web.client.HttpClientErrorException.Conflict e) {
                log.warn("Task execution {} was cancelled by server (409 Conflict). Terminating.", executionId);
                if (handleHolder[0] != null) {
                    if (isLocalProcess) {
                        localProcessProvider.cancel(handleHolder[0]);
                    } else {
                        inProcessProvider.cancel(handleHolder[0]);
                    }
                }
                try {
                    ControlPlaneClient.TaskActionRequest ack = new ControlPlaneClient.TaskActionRequest();
                    ack.workerId = registrationService.getWorkerId();
                    ack.leaseToken = leaseToken;
                    ack.attemptNumber = request.getAttemptNumber();
                    controlPlaneClient.cancelAcknowledge(executionId, ack);
                } catch (Exception ackEx) {
                    log.error("Failed to acknowledge cancellation for {}: {}", executionId, ackEx.getMessage());
                }
            } catch (Exception e) {
                log.error("Failed to renew lease for execution {}: {}", executionId, e.getMessage());
            }
        }, 10, 10, TimeUnit.SECONDS);
        activeLeases.put(executionId, leaseFuture);

        // Initialize log buffer for this execution
        logBufferService.initializeBuffer(executionId);

        // Start log flushing task (every 2s)
        ScheduledFuture<?> logFlusherFuture = leaseRenewalScheduler.scheduleAtFixedRate(() -> {
            flushLogs(executionId, leaseToken, request.getAttemptNumber());
        }, 2, 2, TimeUnit.SECONDS);

        // 3. Dispatch to corresponding provider
        ExecutionResult result;
        ExecutionHandle handle = null;
        try {
            if (isLocalProcess) {
                handle = localProcessProvider.start(request);
                handleHolder[0] = handle;
                result = localProcessProvider.await(handle, Duration.ofSeconds(request.getTimeoutSeconds()));
            } else {
                handle = inProcessProvider.start(request);
                handleHolder[0] = handle;
                result = inProcessProvider.await(handle, Duration.ofSeconds(request.getTimeoutSeconds()));
            }
        } catch (Exception e) {
            log.error("Task execution provider failed: {}", e.getMessage());
            result = new ExecutionResult(1, ExecutionStatus.FAILED, "Execution provider error: " + e.getMessage(), null, null);
        } finally {
            // Cancel lease renewal and log flushing tasks
            leaseFuture.cancel(true);
            activeLeases.remove(executionId);
            logFlusherFuture.cancel(true);
            // Flush remaining logs
            flushLogs(executionId, leaseToken, request.getAttemptNumber());
            logBufferService.clearBuffer(executionId);
        }

        // 4. Report completed result
        TaskResultReport report = new TaskResultReport();
        report.workerId = registrationService.getWorkerId();
        report.leaseToken = leaseToken;
        report.attemptNumber = request.getAttemptNumber();
        report.handlerName = request.getHandlerKey();
        report.status = result.getStatus().name();
        report.exitCode = result.getExitCode();
        report.failureMessage = result.getFailureMessage();
        report.failureCode = result.getFailureCode();
        report.failureCategory = result.getFailureCategory();
        report.retryable = result.getRetryable();
        report.resultData = result.getResultData();
        report.artifactPaths = result.getArtifactPaths();

        try {
            retryService.submitReport(executionId, report);
            String evtType = "SUCCEEDED".equals(report.status) ? "WORKER_TASK_COMPLETED" : "WORKER_TASK_FAILED";
            emitWorkerEvent(evtType, executionId, registrationService.getWorkerId().toString());
        } catch (Exception e) {
            log.error("Failed to submit task completion report for execution {}: {}", executionId, e.getMessage());
        }
    }

    private void emitWorkerEvent(String eventType, UUID executionId, String workerId) {
        try {
            Map<String, Object> payload = new HashMap<>();
            payload.put("eventId", UUID.randomUUID().toString());
            payload.put("eventType", eventType);
            payload.put("sourceApplication", "WORKER_AGENT");
            payload.put("workerId", workerId);
            payload.put("workflowExecutionId", executionId.toString());
            payload.put("timestamp", java.time.OffsetDateTime.now().toString());
            controlPlaneClient.trackEvent(payload);
        } catch (Exception e) {
            log.debug("Failed to emit worker event {}: {}", eventType, e.getMessage());
        }
    }

    private void flushLogs(UUID executionId, String leaseToken, int attemptNumber) {
        List<LogChunkDto> logs = logBufferService.flush(executionId);
        if (logs.isEmpty()) {
            return;
        }
        try {
            ControlPlaneClient.LogRequestDto logReq = new ControlPlaneClient.LogRequestDto();
            logReq.workerId = registrationService.getWorkerId();
            logReq.leaseToken = leaseToken;
            logReq.attemptNumber = attemptNumber;
            logReq.logs = logs;
            controlPlaneClient.sendLogs(executionId, logReq);
        } catch (Exception e) {
            log.error("Failed to send logs for execution {}: {}", executionId, e.getMessage());
            logBufferService.prependLogs(executionId, logs);
        }
    }


}
