package com.platform.workeragent.providers;

import com.platform.executionspi.ExecutionResult;

public interface TaskHandler {
    ExecutionResult handle(TaskExecutionContext context) throws Exception;
    
    default String getTaskType() { return "unknown-task"; }
    default String getHandlerVersion() { return "1.0.0"; }
    default String getTenantScope() { return "all"; }
    default String getNamespaceScope() { return "default"; }
}
