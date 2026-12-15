package com.platform.executionspi;

public enum ExecutionStatus {
    RUNNING,
    WAITING_FOR_EVENT,
    SUCCEEDED,
    FAILED,
    CANCELLED,
    TIMED_OUT
}
