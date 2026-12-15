package com.platform.workeragent.providers;

import com.platform.executionspi.ExecutionHandle;
import com.platform.executionspi.ExecutionResult;
import com.platform.executionspi.ExecutionStatus;
import com.platform.executionspi.TaskExecutionProvider;
import com.platform.executionspi.TaskExecutionRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.*;
import java.util.regex.Pattern;

@Component
public class LocalProcessTaskExecutionProvider implements TaskExecutionProvider {
    private static final Logger log = LoggerFactory.getLogger(LocalProcessTaskExecutionProvider.class);

    private final ExecutorService executorService;
    private final Map<String, Process> activeProcesses = new ConcurrentHashMap<>();
    private final Map<String, Future<ExecutionResult>> futures = new ConcurrentHashMap<>();

    // Strict allowlist for executable names
    private static final Set<String> ALLOWED_EXECUTABLES = Set.of(
            "cmd.exe", "powershell.exe", "echo", "sleep", "ping", "java", "node", "npm"
    );

    public LocalProcessTaskExecutionProvider(@org.springframework.beans.factory.annotation.Qualifier("workerBusinessExecutor") ExecutorService executorService) {
        this.executorService = executorService;
    }

    // Regex to detect dangerous command chaining or shell injection characters
    private static final Pattern INJECTION_PATTERN = Pattern.compile("[|&;<>$`!\n\r]");

    @Override
    public ExecutionHandle start(TaskExecutionRequest request) {
        String id = request.getExecutionId().toString();

        List<String> command = request.getCommandTemplate();
        if (command == null || command.isEmpty()) {
            throw new IllegalArgumentException("Command template cannot be empty for local process provider");
        }

        // Validate command safety
        validateCommandSafety(command);

        Future<ExecutionResult> future = executorService.submit(() -> {
            Process process = null;
            try {
                log.info("Launching local process for task execution {}: {}", id, command);
                ProcessBuilder builder = new ProcessBuilder(command);
                process = builder.start();
                activeProcesses.put(id, process);

                // Start stdout/stderr stream consumer threads
                consumeStream(process.getInputStream(), line -> log.info("[Task {} stdout] {}", id, line));
                consumeStream(process.getErrorStream(), line -> log.error("[Task {} stderr] {}", id, line));

                int exitCode = process.waitFor();
                ExecutionStatus status = (exitCode == 0) ? ExecutionStatus.SUCCEEDED : ExecutionStatus.FAILED;
                return new ExecutionResult(exitCode, status, exitCode == 0 ? null : "Process exited with code " + exitCode, null, null);

            } catch (InterruptedException e) {
                if (process != null) {
                    process.destroyForcibly();
                }
                return new ExecutionResult(130, ExecutionStatus.CANCELLED, "Process interrupted", null, null);
            } catch (Exception e) {
                log.error("Failed to run local process task: {}", e.getMessage());
                return new ExecutionResult(1, ExecutionStatus.FAILED, e.getMessage(), null, null);
            } finally {
                activeProcesses.remove(id);
            }
        });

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
        Process process = activeProcesses.get(id);
        if (process != null) {
            log.info("Forcibly terminating local process for task execution {}", id);
            process.destroyForcibly();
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
            return new ExecutionResult(1, ExecutionStatus.FAILED, "No active process future found", null, null);
        }
        try {
            return future.get(timeout.toMillis(), TimeUnit.MILLISECONDS);
        } catch (TimeoutException e) {
            cancel(handle);
            return new ExecutionResult(124, ExecutionStatus.TIMED_OUT, "Process execution timed out", null, null);
        } catch (InterruptedException | CancellationException e) {
            cancel(handle);
            return new ExecutionResult(130, ExecutionStatus.CANCELLED, "Process execution cancelled", null, null);
        } catch (ExecutionException e) {
            return new ExecutionResult(1, ExecutionStatus.FAILED, e.getCause().getMessage(), null, null);
        } finally {
            activeProcesses.remove(handle.getId());
            futures.remove(handle.getId());
        }
    }

    private void validateCommandSafety(List<String> command) {
        String baseExecutable = new File(command.get(0)).getName().toLowerCase();
        
        // 1. Check executable allowlist
        if (!ALLOWED_EXECUTABLES.contains(baseExecutable)) {
            throw new SecurityException("Command executable '" + command.get(0) + "' is not on the allowed execution list.");
        }

        // 2. Scan all arguments for shell injection markers
        for (int i = 1; i < command.size(); i++) {
            String arg = command.get(i);
            if (INJECTION_PATTERN.matcher(arg).find()) {
                throw new SecurityException("Potential command injection detected in argument: " + arg);
            }
        }
    }

    private void consumeStream(java.io.InputStream stream, java.util.function.Consumer<String> lineConsumer) {
        executorService.submit(() -> {
            try (BufferedReader reader = new BufferedReader(new InputStreamReader(stream))) {
                String line;
                while ((line = reader.readLine()) != null) {
                    lineConsumer.accept(line);
                }
            } catch (Exception e) {
                // stream closed or finished
            }
        });
    }
}
class File {
    private final String path;
    public File(String path) {
        this.path = path;
    }
    public String getName() {
        int idx1 = path.lastIndexOf('/');
        int idx2 = path.lastIndexOf('\\');
        int idx = Math.max(idx1, idx2);
        return idx < 0 ? path : path.substring(idx + 1);
    }
}
