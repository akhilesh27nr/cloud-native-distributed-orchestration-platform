package com.platform.executionspi;

import java.time.Duration;

public interface TaskExecutionProvider {
    ExecutionHandle start(TaskExecutionRequest request);
    ExecutionStatus inspect(ExecutionHandle handle);
    void cancel(ExecutionHandle handle);
    ExecutionResult await(ExecutionHandle handle, Duration timeout);
}
