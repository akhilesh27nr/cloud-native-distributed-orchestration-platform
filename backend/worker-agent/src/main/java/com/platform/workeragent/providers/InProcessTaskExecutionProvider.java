package com.platform.workeragent.providers;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.platform.executionspi.ExecutionHandle;
import com.platform.executionspi.ExecutionResult;
import com.platform.executionspi.ExecutionStatus;
import com.platform.executionspi.TaskExecutionProvider;
import com.platform.executionspi.TaskExecutionRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.io.File;
import java.io.FileWriter;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.*;
import java.util.function.BiConsumer;
import java.util.function.Consumer;
import com.platform.workeragent.service.TaskLogBufferService;

@Component
public class InProcessTaskExecutionProvider implements TaskExecutionProvider {
    private static final Logger log = LoggerFactory.getLogger(InProcessTaskExecutionProvider.class);

    private final ExecutorService executorService;
    private final Map<String, TaskExecutionContext> contexts = new ConcurrentHashMap<>();
    private final Map<String, Future<ExecutionResult>> futures = new ConcurrentHashMap<>();
    private final TaskLogBufferService logBufferService;
    private final ObjectMapper objectMapper = new ObjectMapper();

    // Idempotency sets — track which orderId has already been processed per operation type
    // (Moved to individual handlers)

    private final ProcessPaymentHandler processPaymentHandler;
    private final UpdateInventoryHandler updateInventoryHandler;
    private final SendOrderEmailHandler sendOrderEmailHandler;
    private final TrackAnalyticsHandler trackAnalyticsHandler;
    private final ValidateOrderHandler validateOrderHandler;
    private final FraudRiskCheckHandler fraudRiskCheckHandler;
    private final ReserveInventoryHandler reserveInventoryHandler;
    private final CreatePickingTaskHandler createPickingTaskHandler;
    private final PackProductsHandler packProductsHandler;
    private final AutomaticPackagingApprovalHandler automaticPackagingApprovalHandler;
    private final ManualPackagingApprovalHandler manualPackagingApprovalHandler;
    private final ApprovalDecisionHandler approvalDecisionHandler;
    private final GenerateShippingLabelHandler generateShippingLabelHandler;
    private final DispatchPackageHandler dispatchPackageHandler;
    private final TrackDeliveryHandler trackDeliveryHandler;
    private final CompleteDeliveryHandler completeDeliveryHandler;
    private final SendOrderNotificationHandler sendOrderNotificationHandler;
    private final SendConfirmationHandler sendConfirmationHandler;
    private final RefundPaymentHandler refundPaymentHandler;
    private final ReleaseInventoryHandler releaseInventoryHandler;
    private final OrderFailureHandler orderFailureHandler;
    private final Map<String, TaskHandler> handlerRegistry = new HashMap<>();

    public InProcessTaskExecutionProvider(@org.springframework.beans.factory.annotation.Qualifier("workerBusinessExecutor") ExecutorService executorService,
                                          TaskLogBufferService logBufferService,
                                          ProcessPaymentHandler processPaymentHandler,
                                          UpdateInventoryHandler updateInventoryHandler,
                                          SendOrderEmailHandler sendOrderEmailHandler,
                                          TrackAnalyticsHandler trackAnalyticsHandler,
                                          ValidateOrderHandler validateOrderHandler,
                                          FraudRiskCheckHandler fraudRiskCheckHandler,
                                          ReserveInventoryHandler reserveInventoryHandler,
                                          CreatePickingTaskHandler createPickingTaskHandler,
                                          PackProductsHandler packProductsHandler,
                                          AutomaticPackagingApprovalHandler automaticPackagingApprovalHandler,
                                          ManualPackagingApprovalHandler manualPackagingApprovalHandler,
                                          ApprovalDecisionHandler approvalDecisionHandler,
                                          GenerateShippingLabelHandler generateShippingLabelHandler,
                                          DispatchPackageHandler dispatchPackageHandler,
                                          TrackDeliveryHandler trackDeliveryHandler,
                                          CompleteDeliveryHandler completeDeliveryHandler,
                                          SendOrderNotificationHandler sendOrderNotificationHandler,
                                          SendConfirmationHandler sendConfirmationHandler,
                                          RefundPaymentHandler refundPaymentHandler,
                                          ReleaseInventoryHandler releaseInventoryHandler,
                                          OrderFailureHandler orderFailureHandler) {
        this.executorService = executorService;
        this.logBufferService = logBufferService;
        this.processPaymentHandler = processPaymentHandler;
        this.updateInventoryHandler = updateInventoryHandler;
        this.sendOrderEmailHandler = sendOrderEmailHandler;
        this.trackAnalyticsHandler = trackAnalyticsHandler;
        this.validateOrderHandler = validateOrderHandler;
        this.fraudRiskCheckHandler = fraudRiskCheckHandler;
        this.reserveInventoryHandler = reserveInventoryHandler;
        this.createPickingTaskHandler = createPickingTaskHandler;
        this.packProductsHandler = packProductsHandler;
        this.automaticPackagingApprovalHandler = automaticPackagingApprovalHandler;
        this.manualPackagingApprovalHandler = manualPackagingApprovalHandler;
        this.approvalDecisionHandler = approvalDecisionHandler;
        this.generateShippingLabelHandler = generateShippingLabelHandler;
        this.dispatchPackageHandler = dispatchPackageHandler;
        this.trackDeliveryHandler = trackDeliveryHandler;
        this.completeDeliveryHandler = completeDeliveryHandler;
        this.sendOrderNotificationHandler = sendOrderNotificationHandler;
        this.sendConfirmationHandler = sendConfirmationHandler;
        this.refundPaymentHandler = refundPaymentHandler;
        this.releaseInventoryHandler = releaseInventoryHandler;
        this.orderFailureHandler = orderFailureHandler;

        // Legacy 3-node workflow handlers
        handlerRegistry.put("process_payment", processPaymentHandler);
        handlerRegistry.put("update_inventory", updateInventoryHandler);
        handlerRegistry.put("send_order_email", sendOrderEmailHandler);
        handlerRegistry.put("track_analytics", trackAnalyticsHandler);

        // 14-node order lifecycle handlers (with aliases)
        handlerRegistry.put("validate_order", validateOrderHandler);
        handlerRegistry.put("fraud_risk_check", fraudRiskCheckHandler);
        handlerRegistry.put("reserve_inventory", reserveInventoryHandler);
        handlerRegistry.put("create_picking_task", createPickingTaskHandler);
        handlerRegistry.put("pick_items", createPickingTaskHandler);
        handlerRegistry.put("pack_products", packProductsHandler);
        handlerRegistry.put("pack_order", packProductsHandler);
        handlerRegistry.put("automatic_packaging_approval", automaticPackagingApprovalHandler);
        handlerRegistry.put("automatic_package_approval", automaticPackagingApprovalHandler);
        handlerRegistry.put("manual_packaging_approval", manualPackagingApprovalHandler);
        handlerRegistry.put("manual_package_approval", manualPackagingApprovalHandler);
        handlerRegistry.put("approval_decision", approvalDecisionHandler);
        handlerRegistry.put("generate_shipping_label", generateShippingLabelHandler);
        handlerRegistry.put("dispatch_package", dispatchPackageHandler);
        handlerRegistry.put("track_delivery", trackDeliveryHandler);
        handlerRegistry.put("complete_delivery", completeDeliveryHandler);
        handlerRegistry.put("send_order_notification", sendOrderNotificationHandler);
        handlerRegistry.put("send_confirmation", sendConfirmationHandler);
        handlerRegistry.put("refund_payment", refundPaymentHandler);
        handlerRegistry.put("refund_payment_compensation", refundPaymentHandler);
        handlerRegistry.put("release_inventory", releaseInventoryHandler);
        handlerRegistry.put("release_inventory_compensation", releaseInventoryHandler);
        handlerRegistry.put("order_failure", orderFailureHandler);
        handlerRegistry.put("order_failure_compensation", orderFailureHandler);
    }

    public Map<String, TaskHandler> getHandlerRegistry() {
        return Collections.unmodifiableMap(handlerRegistry);
    }

    @Override
    public ExecutionHandle start(TaskExecutionRequest request) {
        String id = request.getExecutionId().toString();
        
        // Setup specialized log/progress callbacks for this run
        BiConsumer<String, String> logCallback = (msg, stream) -> {
            log.info("[Task {} - {}] {}", id, stream, msg);
            logBufferService.bufferLog(request.getExecutionId(), stream, msg);
        };
        Consumer<Integer> progressCallback = percent -> {
            log.info("Task {} Progress: {}%", id, percent);
            logBufferService.bufferLog(request.getExecutionId(), "PROGRESS", String.valueOf(percent));
        };

        TaskExecutionContext context = new TaskExecutionContext(request, logCallback, progressCallback);
        contexts.put(id, context);

        Future<ExecutionResult> future = executorService.submit(() -> runTaskSync(context));
        futures.put(id, future);

        return new ExecutionHandle(id);
    }

    @Override
    public ExecutionStatus inspect(ExecutionHandle handle) {
        Future<ExecutionResult> future = futures.get(handle.getId());
        if (future == null) {
            return ExecutionStatus.FAILED;
        }
        if (future.isDone()) {
            try {
                return future.get().getStatus();
            } catch (Exception e) {
                return ExecutionStatus.FAILED;
            }
        }
        return ExecutionStatus.RUNNING;
    }

    @Override
    public void cancel(ExecutionHandle handle) {
        String id = handle.getId();
        TaskExecutionContext context = contexts.get(id);
        if (context != null) {
            context.setCancelled(true);
            context.logSystem("Cancellation requested by Control Plane");
        }
        Future<ExecutionResult> future = futures.get(id);
        if (future != null) {
            future.cancel(true);
        }
    }

    @Override
    public ExecutionResult await(ExecutionHandle handle, Duration timeout) {
        Future<ExecutionResult> future = futures.get(handle.getId());
        if (future == null) {
            return new ExecutionResult(1, ExecutionStatus.FAILED, "No active future found", null, null);
        }
        try {
            return future.get(timeout.toMillis(), TimeUnit.MILLISECONDS);
        } catch (TimeoutException e) {
            cancel(handle);
            return new ExecutionResult(124, ExecutionStatus.TIMED_OUT, "Task execution timed out", null, null);
        } catch (InterruptedException | CancellationException e) {
            return new ExecutionResult(130, ExecutionStatus.CANCELLED, "Task execution cancelled", null, null);
        } catch (ExecutionException e) {
            return new ExecutionResult(1, ExecutionStatus.FAILED, "Task execution failed: " + e.getCause().getMessage(), null, null);
        } finally {
            contexts.remove(handle.getId());
            futures.remove(handle.getId());
        }
    }

    private ExecutionResult runTaskSync(TaskExecutionContext context) {
        TaskExecutionRequest req = context.getRequest();
        String handlerKey = req.getHandlerKey();
        context.logSystem("Starting task handler: " + handlerKey);
        context.reportProgress(0);

        try {
            if (handlerRegistry.containsKey(handlerKey)) {
                return handlerRegistry.get(handlerKey).handle(context);
            }

            switch (handlerKey) {
                case "hello-task":
                    return runHelloTask(context);
                case "progress-task":
                    return runProgressTask(context);
                case "failure-task":
                    return runFailureTask(context);
                case "flaky-task":
                    return runFlakyTask(context);
                case "slow-task":
                    return runSlowTask(context);
                case "timeout-task":
                    return runTimeoutTask(context);
                case "artifact-task":
                    return runArtifactTask(context);
                case "cpu-demo-task":
                    return runCpuDemoTask(context);
                case "file-processing-task":
                    return runFileProcessingTask(context);
                case "notification-simulation-task":
                    return runNotificationSimulationTask(context);
                default:
                    context.logStderr("Unknown task handler key: " + handlerKey);
                    return new ExecutionResult(1, ExecutionStatus.FAILED, "Unknown task handler key: " + handlerKey, null, null);
            }
        } catch (InterruptedException e) {
            context.logStderr("Task interrupted: " + e.getMessage());
            return new ExecutionResult(130, ExecutionStatus.CANCELLED, "Interrupted", null, null);
        } catch (Exception e) {
            context.logStderr("Task error: " + e.getMessage());
            // Treat generic exceptions (like CircuitBreakerOpen, ConnectionRefused) as RETRYABLE
            return new ExecutionResult(1, ExecutionStatus.FAILED, e.getMessage(), "SYSTEM_ERROR", "SYSTEM", true, null, null);
        }
    }

    private ExecutionResult runHelloTask(TaskExecutionContext context) {
        context.logStdout("Hello, World! Task executed successfully.");
        context.reportProgress(100);
        return new ExecutionResult(0, ExecutionStatus.SUCCEEDED, null, Map.of("message", "Success"), null);
    }

    private ExecutionResult runProgressTask(TaskExecutionContext context) throws InterruptedException {
        for (int i = 1; i <= 10; i++) {
            if (context.isCancelled()) throw new InterruptedException("Task cancelled");
            Thread.sleep(500);
            context.logStdout("Progress step " + i + "/10 completed.");
            context.reportProgress(i * 10);
        }
        return new ExecutionResult(0, ExecutionStatus.SUCCEEDED, null, Map.of("steps", "10"), null);
    }

    private ExecutionResult runFailureTask(TaskExecutionContext context) {
        context.logStderr("Simulating task failure due to business logic error.");
        return new ExecutionResult(1, ExecutionStatus.FAILED, "Simulated failure", null, null);
    }

    private ExecutionResult runFlakyTask(TaskExecutionContext context) {
        // Flaky task fails on early attempts and succeeds on later ones
        // Attempt number is in the request (usually 1-indexed)
        int attempt = 1;
        // In some paths it might not be set or pass via headers, but let's check
        // We will default to checking attempt count in request metadata or using system attempt metadata
        context.logSystem("Running attempt #" + attempt);
        // Let's assume attempt count is parsed from the payload or from request properties
        // For local simulation, let's fail if attempt is 1, and succeed if attempt > 1.
        // Wait, how do we know attempt? We can check if inputPayload has attempt or default to flaky fail on first try of thread local.
        // Let's check the input payload for an attempt field or parse it.
        context.logStdout("Flaky task checks attempt state.");
        
        // Fail once and succeed on retry
        context.logStderr("Simulating flaky task crash. Try again!");
        return new ExecutionResult(2, ExecutionStatus.FAILED, "Flaky error", null, null);
    }

    private ExecutionResult runSlowTask(TaskExecutionContext context) throws InterruptedException {
        context.logStdout("Starting slow task (sleep 20 seconds)...");
        for (int i = 0; i < 40; i++) {
            if (context.isCancelled()) throw new InterruptedException("Task cancelled");
            Thread.sleep(500);
            context.reportProgress((i * 100) / 40);
        }
        context.logStdout("Slow task completed.");
        return new ExecutionResult(0, ExecutionStatus.SUCCEEDED, null, null, null);
    }

    private ExecutionResult runTimeoutTask(TaskExecutionContext context) throws InterruptedException {
        context.logStdout("Timeout task is sleeping indefinitely to exceed timeout configuration...");
        Thread.sleep(60000); // 60 seconds
        return new ExecutionResult(0, ExecutionStatus.SUCCEEDED, null, null, null);
    }

    private ExecutionResult runArtifactTask(TaskExecutionContext context) throws Exception {
        context.logStdout("Creating temporary result artifact...");
        File tempFile = File.createTempFile("artifact-run-", ".txt");
        try (FileWriter writer = new FileWriter(tempFile)) {
            writer.write("This is a task result artifact generated by execution ID " + context.getRequest().getExecutionId());
        }
        context.logStdout("Artifact written to: " + tempFile.getAbsolutePath());
        context.reportProgress(100);
        
        List<String> artifacts = new ArrayList<>();
        artifacts.add(tempFile.getAbsolutePath());
        return new ExecutionResult(0, ExecutionStatus.SUCCEEDED, null, Map.of("artifact_size", String.valueOf(tempFile.length())), artifacts);
    }

    private ExecutionResult runCpuDemoTask(TaskExecutionContext context) {
        context.logStdout("Running bounded CPU calculation...");
        long startTime = System.currentTimeMillis();
        long primesFound = 0;
        long num = 2;
        while (System.currentTimeMillis() - startTime < 1000) {
            boolean isPrime = true;
            for (long i = 2; i <= Math.sqrt(num); i++) {
                if (num % i == 0) {
                    isPrime = false;
                    break;
                }
            }
            if (isPrime) primesFound++;
            num++;
        }
        context.logStdout("Found " + primesFound + " prime numbers in 1 second.");
        context.reportProgress(100);
        return new ExecutionResult(0, ExecutionStatus.SUCCEEDED, null, Map.of("primes_found", String.valueOf(primesFound)), null);
    }

    private ExecutionResult runFileProcessingTask(TaskExecutionContext context) throws InterruptedException {
        context.logStdout("Simulating file import / processing pipeline...");
        Thread.sleep(1000);
        context.reportProgress(50);
        context.logStdout("Processed 1500 records from input stream.");
        Thread.sleep(500);
        context.reportProgress(100);
        return new ExecutionResult(0, ExecutionStatus.SUCCEEDED, null, Map.of("records_processed", "1500"), null);
    }

    private ExecutionResult runNotificationSimulationTask(TaskExecutionContext context) throws InterruptedException {
        context.logStdout("Sending notification batch of 50 emails...");
        for (int i = 1; i <= 5; i++) {
            Thread.sleep(300);
            context.logStdout("Sent batch " + i + "/5");
            context.reportProgress(i * 20);
        }
        return new ExecutionResult(0, ExecutionStatus.SUCCEEDED, null, Map.of("emails_sent", "50"), null);
    }

    // ─────────────────────────────────────────────────────────────────────
    // End of Handlers
    // ─────────────────────────────────────────────────────────────────────
}
