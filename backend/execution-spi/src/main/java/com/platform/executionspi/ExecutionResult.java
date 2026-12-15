package com.platform.executionspi;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public class ExecutionResult {
    private int exitCode;
    private ExecutionStatus status;
    private String failureMessage;
    private String failureCode;
    private String failureCategory;
    private Boolean retryable;
    private Map<String, String> resultData = new HashMap<>();
    private List<String> artifactPaths = new ArrayList<>();

    public ExecutionResult() {}

    public ExecutionResult(int exitCode, ExecutionStatus status, String failureMessage, 
                           Map<String, String> resultData, List<String> artifactPaths) {
        this.exitCode = exitCode;
        this.status = status;
        this.failureMessage = failureMessage;
        this.resultData = resultData;
        this.artifactPaths = artifactPaths;
    }

    public ExecutionResult(int exitCode, ExecutionStatus status, String failureMessage,
                           String failureCode, String failureCategory, Boolean retryable,
                           Map<String, String> resultData, List<String> artifactPaths) {
        this.exitCode = exitCode;
        this.status = status;
        this.failureMessage = failureMessage;
        this.failureCode = failureCode;
        this.failureCategory = failureCategory;
        this.retryable = retryable;
        this.resultData = resultData;
        this.artifactPaths = artifactPaths;
    }

    public int getExitCode() {
        return exitCode;
    }

    public void setExitCode(int exitCode) {
        this.exitCode = exitCode;
    }

    public ExecutionStatus getStatus() {
        return status;
    }

    public void setStatus(ExecutionStatus status) {
        this.status = status;
    }

    public String getFailureMessage() {
        return failureMessage;
    }

    public void setFailureMessage(String failureMessage) {
        this.failureMessage = failureMessage;
    }

    public String getFailureCode() {
        return failureCode;
    }

    public void setFailureCode(String failureCode) {
        this.failureCode = failureCode;
    }

    public String getFailureCategory() {
        return failureCategory;
    }

    public void setFailureCategory(String failureCategory) {
        this.failureCategory = failureCategory;
    }

    public Boolean getRetryable() {
        return retryable;
    }

    public void setRetryable(Boolean retryable) {
        this.retryable = retryable;
    }

    public Map<String, String> getResultData() {
        return resultData;
    }

    public void setResultData(Map<String, String> resultData) {
        this.resultData = resultData;
    }

    public List<String> getArtifactPaths() {
        return artifactPaths;
    }

    public void setArtifactPaths(List<String> artifactPaths) {
        this.artifactPaths = artifactPaths;
    }
}
