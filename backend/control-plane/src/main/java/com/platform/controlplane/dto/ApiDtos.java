package com.platform.controlplane.dto;

import java.time.OffsetDateTime;
import java.util.UUID;
import java.util.Map;
import java.util.List;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class ApiDtos {

    public static class CreateNamespaceDto {
        @NotBlank
        @Size(max = 50)
        public String key;

        @NotBlank
        @Size(max = 100)
        public String name;

        public String description;
    }

    public static class CreateTaskDto {
        @NotBlank
        @Size(max = 100)
        public String taskKey;

        @NotBlank
        @Size(max = 100)
        public String name;

        public String description;
    }

    public static class CreateWorkflowDto {
        @NotBlank
        @Size(max = 100)
        public String workflowKey;

        @NotBlank
        @Size(max = 100)
        public String name;

        public String description;
    }

    public static class WorkflowExecutionSummary {
        public UUID id;
        public String status;
        public String businessReference;
        public OffsetDateTime startedAt;
        public OffsetDateTime completedAt;
        public String duration;
    }

    public static class WorkflowExecutionDetails extends WorkflowExecutionSummary {
        public UUID tenantId;
        public UUID namespaceId;
        public String inputPayload;
        public String resultSummary;
        public String failureMessage;
    }

    public static class WorkflowNodeExecutionDto {
        public UUID id;
        public String nodeKey;
        public String status;
        public String nodeType;
        public OffsetDateTime startedAt;
        public OffsetDateTime completedAt;
        public String errorDetails;
        public List<String> dependencies;
    }

    public static class TaskExecutionSummary {
        public UUID id;
        public String status;
        public String businessReference;
        public OffsetDateTime startedAt;
        public OffsetDateTime completedAt;
        public String workerId;
    }

    public static class TaskExecutionDetails extends TaskExecutionSummary {
        public UUID tenantId;
        public UUID namespaceId;
        public String inputPayload;
        public String resultSummary;
        public String failureMessage;
        public String failureType;
        public Integer exitCode;
        public Integer retryCount;
    }

    public static class WorkerDto {
        public UUID id;
        public String workerKey;
        public String instanceName;
        public String hostName;
        public String workerVersion;
        public String status;
        public OffsetDateTime lastHeartbeatAt;
        public Integer activeExecutionCount;
        public Integer maxConcurrency;
        public String labels;
        public String capabilities;
        public String supportedTaskTypes;
    }

    public static class AuditEventDto {
        public UUID id;
        public UUID namespaceId;
        public String userId;
        public String action;
        public String resourceType;
        public UUID resourceId;
        public String status;
        public String details;
        public OffsetDateTime createdAt;
    }

    public static class DashboardMetricsDto {
        public long activeWorkflows;
        public long failedWorkflows;
        public long activeTasks;
        public long failedTasks;
        public long activeWorkers;
        public long tasksInQueue;
    }

    public static class PaginatedResponse<T> {
        public List<T> items;
        public int page;
        public int size;
        public long totalItems;
        public int totalPages;
        public boolean hasNext;
        public boolean hasPrevious;

        public PaginatedResponse(List<T> items, int page, int size, long totalItems, int totalPages, boolean hasNext, boolean hasPrevious) {
            this.items = items;
            this.page = page;
            this.size = size;
            this.totalItems = totalItems;
            this.totalPages = totalPages;
            this.hasNext = hasNext;
            this.hasPrevious = hasPrevious;
        }

        public static <T> PaginatedResponse<T> fromPage(org.springframework.data.domain.Page<T> page) {
            return new PaginatedResponse<>(
                page.getContent(),
                page.getNumber(),
                page.getSize(),
                page.getTotalElements(),
                page.getTotalPages(),
                page.hasNext(),
                page.hasPrevious()
            );
        }
    }
}
