package com.platform.controlplane.dto;

import com.platform.controlplane.domain.*;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import java.util.stream.Collectors;

public class DtoMapper {

    public static ApiDtos.WorkflowExecutionSummary mapWorkflowSummary(WorkflowExecution exec) {
        ApiDtos.WorkflowExecutionSummary dto = new ApiDtos.WorkflowExecutionSummary();
        dto.id = exec.getId();
        dto.status = exec.getStatus() != null ? exec.getStatus().name() : null;
        dto.businessReference = exec.getBusinessReferenceId();
        dto.startedAt = exec.getStartedAt();
        dto.completedAt = exec.getFinishedAt();
        if (exec.getStartedAt() != null && exec.getFinishedAt() != null) {
            dto.duration = java.time.Duration.between(exec.getStartedAt(), exec.getFinishedAt()).toString();
        }
        return dto;
    }

    public static ApiDtos.WorkflowExecutionDetails mapWorkflowDetails(WorkflowExecution exec) {
        ApiDtos.WorkflowExecutionDetails dto = new ApiDtos.WorkflowExecutionDetails();
        dto.id = exec.getId();
        dto.status = exec.getStatus() != null ? exec.getStatus().name() : null;
        dto.businessReference = exec.getBusinessReferenceId();
        dto.startedAt = exec.getStartedAt();
        dto.completedAt = exec.getFinishedAt();
        dto.tenantId = exec.getTenantId();
        dto.namespaceId = exec.getNamespace() != null ? exec.getNamespace().getId() : null;
        dto.inputPayload = exec.getInputPayload();
        dto.resultSummary = null;
        dto.failureMessage = exec.getFailureMessage();
        return dto;
    }

    public static ApiDtos.TaskExecutionSummary mapTaskSummary(TaskExecution exec) {
        ApiDtos.TaskExecutionSummary dto = new ApiDtos.TaskExecutionSummary();
        dto.id = exec.getId();
        dto.status = exec.getStatus() != null ? exec.getStatus().name() : null;
        dto.businessReference = exec.getBusinessReferenceId();
        dto.startedAt = exec.getStartedAt();
        dto.completedAt = exec.getFinishedAt();
        dto.workerId = exec.getWorkerId() != null ? exec.getWorkerId().toString() : null;
        return dto;
    }

    public static ApiDtos.TaskExecutionDetails mapTaskDetails(TaskExecution exec) {
        ApiDtos.TaskExecutionDetails dto = new ApiDtos.TaskExecutionDetails();
        dto.id = exec.getId();
        dto.status = exec.getStatus() != null ? exec.getStatus().name() : null;
        dto.businessReference = exec.getBusinessReferenceId();
        dto.startedAt = exec.getStartedAt();
        dto.completedAt = exec.getFinishedAt();
        dto.workerId = exec.getWorkerId() != null ? exec.getWorkerId().toString() : null;
        dto.tenantId = exec.getTenantId();
        dto.namespaceId = exec.getNamespace() != null ? exec.getNamespace().getId() : null;
        dto.inputPayload = exec.getInputPayload();
        dto.resultSummary = exec.getResultSummary();
        dto.failureMessage = exec.getFailureMessage();
        dto.failureType = exec.getFailureType() != null ? exec.getFailureType().name() : null;
        dto.exitCode = exec.getExitCode();
        dto.retryCount = exec.getAttemptNumber();
        return dto;
    }

    public static ApiDtos.WorkerDto mapWorker(Worker w) {
        ApiDtos.WorkerDto dto = new ApiDtos.WorkerDto();
        dto.id = w.getId();
        dto.workerKey = w.getWorkerKey();
        dto.instanceName = w.getInstanceName();
        dto.hostName = w.getHostName();
        dto.workerVersion = w.getWorkerVersion();
        dto.status = w.getStatus() != null ? w.getStatus().name() : null;
        dto.lastHeartbeatAt = w.getLastHeartbeatAt();
        dto.activeExecutionCount = w.getActiveExecutionCount();
        dto.maxConcurrency = w.getMaxConcurrency();
        dto.labels = w.getLabels();
        dto.capabilities = w.getCapabilities();
        dto.supportedTaskTypes = w.getSupportedTaskTypes();
        return dto;
    }

    public static ApiDtos.AuditEventDto mapAuditEvent(AuditEvent e) {
        ApiDtos.AuditEventDto dto = new ApiDtos.AuditEventDto();
        dto.id = e.getId();
        dto.namespaceId = e.getNamespaceId();
        dto.userId = e.getActorSubject();
        dto.action = e.getAction();
        dto.resourceType = e.getEntityType();
        dto.resourceId = e.getEntityId();
        dto.status = e.getOutcome();
        dto.details = e.getDetails();
        dto.createdAt = e.getCreatedAt();
        return dto;
    }

    public static Page<ApiDtos.WorkflowExecutionSummary> mapWorkflowPage(Page<WorkflowExecution> page) {
        return new PageImpl<>(page.getContent().stream().map(DtoMapper::mapWorkflowSummary).collect(Collectors.toList()), page.getPageable(), page.getTotalElements());
    }

    public static Page<ApiDtos.TaskExecutionSummary> mapTaskPage(Page<TaskExecution> page) {
        return new PageImpl<>(page.getContent().stream().map(DtoMapper::mapTaskSummary).collect(Collectors.toList()), page.getPageable(), page.getTotalElements());
    }
    
    public static Page<ApiDtos.AuditEventDto> mapAuditPage(Page<AuditEvent> page) {
        return new PageImpl<>(page.getContent().stream().map(DtoMapper::mapAuditEvent).collect(Collectors.toList()), page.getPageable(), page.getTotalElements());
    }
}
