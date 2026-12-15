package com.platform.controlplane.api;

import com.platform.controlplane.domain.*;

import com.platform.controlplane.dto.ApiDtos;
import com.platform.controlplane.dto.DtoMapper;
import org.springframework.security.access.prepost.PreAuthorize;
import com.fasterxml.jackson.databind.JsonNode;
import com.platform.controlplane.domain.state.TaskExecutionStateMachine;
import com.platform.controlplane.domain.state.WorkflowExecutionStateMachine;
import com.platform.controlplane.domain.WorkflowNodeExecution.NodeStatus;
import com.platform.controlplane.domain.WorkflowExecution.WorkflowStatus;
import com.platform.controlplane.orchestrator.WorkflowOrchestrator;
import com.platform.controlplane.orchestrator.WorkflowValidationService;
import com.platform.controlplane.service.DashboardProjectionService;
import com.platform.controlplane.outbox.OutboxService;
import com.platform.controlplane.repository.*;
import com.platform.controlplane.scheduling.QuartzSchedulerService;
import com.platform.eventcontracts.TaskDispatchMessage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
import jakarta.validation.Valid;

import java.time.OffsetDateTime;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/v1")
@PreAuthorize("hasAnyRole('VIEWER', 'OPERATOR', 'PLATFORM_ADMIN')")
public class PlatformApiController {
    private static final Logger log = LoggerFactory.getLogger(PlatformApiController.class);

    private final NamespaceRepository namespaceRepository;
    private final TaskDefinitionRepository taskDefinitionRepository;
    private final TaskDefinitionVersionRepository taskDefinitionVersionRepository;
    private final TaskExecutionRepository taskExecutionRepository;
    private final WorkflowDefinitionRepository workflowDefinitionRepository;
    private final WorkflowDefinitionVersionRepository workflowDefinitionVersionRepository;
    private final WorkflowNodeRepository workflowNodeRepository;
    private final WorkflowEdgeRepository workflowEdgeRepository;
    private final WorkflowExecutionRepository workflowExecutionRepository;
    private final WorkflowNodeExecutionRepository workflowNodeExecutionRepository;
    private final TaskScheduleRepository scheduleRepository;
    private final WorkerRepository workerRepository;
    private final WorkerUtilizationHistoryRepository workerUtilizationHistoryRepository;
    private final ExecutionLogChunkRepository logChunkRepository;
    private final AuditEventRepository auditEventRepository;

    private final TaskExecutionStateMachine taskStateMachine;
    private final WorkflowExecutionStateMachine workflowStateMachine;
    private final com.platform.controlplane.domain.state.WorkflowNodeExecutionStateMachine nodeStateMachine;
    private final WorkflowOrchestrator workflowOrchestrator;
    private final WorkflowValidationService validationService;
    private final QuartzSchedulerService quartzScheduler;
    private final OutboxService outboxService;
    private final com.platform.controlplane.repository.TenantMembershipRepository tenantMembershipRepository;
    private final com.platform.controlplane.security.AdmissionController admissionController;
    private final DashboardProjectionService dashboardProjectionService;
    private final com.platform.controlplane.service.IdempotencyService idempotencyService;

    // Track active SSE emitters for log streaming
    private final Map<UUID, List<SseEmitter>> sseEmitters = new ConcurrentHashMap<>();

    public PlatformApiController(NamespaceRepository namespaceRepository,
                                 TaskDefinitionRepository taskDefinitionRepository,
                                 TaskDefinitionVersionRepository taskDefinitionVersionRepository,
                                 TaskExecutionRepository taskExecutionRepository,
                                 WorkflowDefinitionRepository workflowDefinitionRepository,
                                 WorkflowDefinitionVersionRepository workflowDefinitionVersionRepository,
                                 WorkflowNodeRepository workflowNodeRepository,
                                 WorkflowEdgeRepository workflowEdgeRepository,
                                 WorkflowExecutionRepository workflowExecutionRepository,
                                 WorkflowNodeExecutionRepository workflowNodeExecutionRepository,
                                 TaskScheduleRepository scheduleRepository,
                                 WorkerRepository workerRepository,
                                 WorkerUtilizationHistoryRepository workerUtilizationHistoryRepository,
                                 ExecutionLogChunkRepository logChunkRepository,
                                 AuditEventRepository auditEventRepository,
                                 TaskExecutionStateMachine taskStateMachine,
                                 WorkflowExecutionStateMachine workflowStateMachine,
                                 com.platform.controlplane.domain.state.WorkflowNodeExecutionStateMachine nodeStateMachine,
                                 WorkflowOrchestrator workflowOrchestrator,
                                 WorkflowValidationService validationService,
                                 QuartzSchedulerService quartzScheduler,
                                 OutboxService outboxService, 
                                 com.platform.controlplane.repository.TenantMembershipRepository tenantMembershipRepository, 
                                 com.platform.controlplane.security.AdmissionController admissionController,
                                 DashboardProjectionService dashboardProjectionService,
                                 com.platform.controlplane.service.IdempotencyService idempotencyService) {
        this.namespaceRepository = namespaceRepository;
        this.taskDefinitionRepository = taskDefinitionRepository;
        this.taskDefinitionVersionRepository = taskDefinitionVersionRepository;
        this.taskExecutionRepository = taskExecutionRepository;
        this.workflowDefinitionRepository = workflowDefinitionRepository;
        this.workflowDefinitionVersionRepository = workflowDefinitionVersionRepository;
        this.workflowNodeRepository = workflowNodeRepository;
        this.workflowEdgeRepository = workflowEdgeRepository;
        this.workflowExecutionRepository = workflowExecutionRepository;
        this.workflowNodeExecutionRepository = workflowNodeExecutionRepository;
        this.scheduleRepository = scheduleRepository;
        this.workerRepository = workerRepository;
        this.workerUtilizationHistoryRepository = workerUtilizationHistoryRepository;
        this.logChunkRepository = logChunkRepository;
        this.auditEventRepository = auditEventRepository;
        this.taskStateMachine = taskStateMachine;
        this.workflowStateMachine = workflowStateMachine;
        this.nodeStateMachine = nodeStateMachine;
        this.workflowOrchestrator = workflowOrchestrator;
        this.validationService = validationService;
        this.quartzScheduler = quartzScheduler;
        this.outboxService = outboxService;
        this.tenantMembershipRepository = tenantMembershipRepository;
        this.admissionController = admissionController;
        this.dashboardProjectionService = dashboardProjectionService;
        this.idempotencyService = idempotencyService;
    }

    private String getCurrentUser() {
        if (SecurityContextHolder.getContext().getAuthentication() != null) {
            return SecurityContextHolder.getContext().getAuthentication().getName();
        }
        return "anonymous";
    }



    // --- AUDIT API ---

    @GetMapping("/audit-events")
    public ApiDtos.PaginatedResponse<ApiDtos.AuditEventDto> getAuditEvents(@RequestParam UUID namespaceId,
                                           @RequestParam(defaultValue = "0") int page,
                                           @RequestParam(defaultValue = "20") int size,
                                           @RequestParam(defaultValue = "createdAt,desc") String sort) {
        String[] sortParams = sort.split(",");
        Sort.Direction direction = sortParams.length > 1 && sortParams[1].equalsIgnoreCase("asc") ? Sort.Direction.ASC : Sort.Direction.DESC;
        Pageable pageable = PageRequest.of(page, size, Sort.by(direction, sortParams[0]));
        return ApiDtos.PaginatedResponse.fromPage(DtoMapper.mapAuditPage(auditEventRepository.findByNamespaceId(namespaceId, pageable)));
    }

    // --- SEARCH API ---

    public static class SearchResultDto {
        public String type;
        public String title;
        public String subtitle;
        public String id;
        public String route;
        
        public SearchResultDto(String type, String title, String subtitle, String id, String route) {
            this.type = type;
            this.title = title;
            this.subtitle = subtitle;
            this.id = id;
            this.route = route;
        }
    }

    @GetMapping("/search")
    public List<SearchResultDto> search(@RequestParam UUID namespaceId, @RequestParam String q) {
        List<SearchResultDto> results = new ArrayList<>();
        if (q == null || q.isBlank()) return results;
        String query = q.toLowerCase();

        // 1. Search workflows
        List<WorkflowExecution> workflows = workflowExecutionRepository.findByNamespaceId(namespaceId, PageRequest.of(0, 10, org.springframework.data.domain.Sort.by("startedAt").descending())).getContent();
        for (WorkflowExecution w : workflows) {
            if (w.getId().toString().contains(query) || 
                (w.getBusinessReferenceId() != null && w.getBusinessReferenceId().toLowerCase().contains(query))) {
                String title = w.getBusinessReferenceId() != null ? w.getBusinessReferenceId() : "Workflow " + w.getId().toString().substring(0,8);
                results.add(new SearchResultDto("WORKFLOW_EXECUTION", title, w.getStatus().name(), w.getId().toString(), "/workflow-executions/" + w.getId()));
            }
        }
        
        // 2. Search tasks
        List<TaskExecution> tasks = taskExecutionRepository.findByNamespaceId(namespaceId, PageRequest.of(0, 10, org.springframework.data.domain.Sort.by("startedAt").descending())).getContent();
        for (TaskExecution t : tasks) {
            if (t.getId().toString().contains(query) || 
                (t.getBusinessReferenceId() != null && t.getBusinessReferenceId().toLowerCase().contains(query))) {
                String title = t.getBusinessReferenceId() != null ? "Task: " + t.getBusinessReferenceId() : "Task " + t.getId().toString().substring(0,8);
                results.add(new SearchResultDto("TASK_EXECUTION", title, t.getStatus().name(), t.getId().toString(), "/task-executions/" + t.getId()));
            }
        }
        
        return results;
    }

    // --- TASK DEFINITIONS API ---

    @GetMapping("/tasks")
    public ApiDtos.PaginatedResponse<TaskDefinition> getTaskDefinitions(@RequestParam UUID namespaceId, 
                                                    @RequestParam(defaultValue = "0") int page,
                                                    @RequestParam(defaultValue = "20") int size) {
        return ApiDtos.PaginatedResponse.fromPage(taskDefinitionRepository.findByNamespaceIdAndArchived(namespaceId, false, PageRequest.of(page, size, Sort.by("taskKey").ascending())));
    }

    @PreAuthorize("hasAnyRole(\'OPERATOR\', \'PLATFORM_ADMIN\')")

    @PostMapping("/tasks")
    @Transactional
    public ResponseEntity<TaskDefinition> createTask(@RequestParam UUID namespaceId, @Valid @RequestBody ApiDtos.CreateTaskDto payload) {
        Namespace ns = namespaceRepository.findByIdAndTenantId(namespaceId, com.platform.controlplane.security.TenantContext.getTenantId()).orElseThrow();
        String taskKey = payload.taskKey;
        String name = payload.name;
        String desc = payload.description;

        if (taskDefinitionRepository.findByNamespaceIdAndTaskKey(namespaceId, taskKey).isPresent()) {
            return ResponseEntity.status(HttpStatus.CONFLICT).build();
        }

        TaskDefinition def = new TaskDefinition(ns, taskKey, name, desc, getCurrentUser());
        def.setTenantId(com.platform.controlplane.security.TenantContext.getTenantId());
        TaskDefinition saved = taskDefinitionRepository.save(def);

        auditEventRepository.save(new AuditEvent(namespaceId, getCurrentUser(), "CREATE", "TASK_DEFINITION", saved.getId(), "SUCCESS", "Created task " + taskKey, null, null));
        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }

    @GetMapping("/tasks/{taskId}/versions")
    public List<TaskDefinitionVersion> getTaskVersions(@PathVariable UUID taskId) {
        return taskDefinitionVersionRepository.findByTaskDefinitionIdOrderByVersionNumberDesc(taskId);
    }

    @PreAuthorize("hasAnyRole(\'OPERATOR\', \'PLATFORM_ADMIN\')")

    @PostMapping("/tasks/{taskId}/versions")
    @Transactional
    public ResponseEntity<TaskDefinitionVersion> createTaskVersion(@PathVariable UUID taskId, 
                                                                    @Valid @RequestBody TaskDefinitionVersion version) {
        admissionController.admitTask(com.platform.controlplane.security.TenantContext.getTenantId());
        TaskDefinition def = taskDefinitionRepository.findByIdAndTenantId(taskId, com.platform.controlplane.security.TenantContext.getTenantId()).orElseThrow();
        
        List<TaskDefinitionVersion> existing = taskDefinitionVersionRepository.findByTaskDefinitionIdOrderByVersionNumberDesc(taskId);
        int nextVersionNumber = existing.isEmpty() ? 1 : existing.get(0).getVersionNumber() + 1;

        version.setTaskDefinition(def);
        version.setTenantId(com.platform.controlplane.security.TenantContext.getTenantId());
        version.setVersionNumber(nextVersionNumber);
        version.setCreatedBy(getCurrentUser());
        version.setPublished(true); // Auto-publish for demo simplicity

        TaskDefinitionVersion saved = taskDefinitionVersionRepository.save(version);
        
        def.setCurrentVersion(saved);
        taskDefinitionRepository.save(def);

        auditEventRepository.save(new AuditEvent(def.getNamespace().getId(), getCurrentUser(), "PUBLISH_VERSION", "TASK_DEFINITION", taskId, "SUCCESS", "Published task version " + nextVersionNumber, null, null));
        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }

    // Submit standalone task manually
    @PreAuthorize("hasAnyRole(\'OPERATOR\', \'PLATFORM_ADMIN\')")
    @PostMapping("/tasks/{taskId}/executions")
    @Transactional
    public ResponseEntity<?> triggerTask(@PathVariable UUID taskId, 
                                         @RequestBody(required = false) JsonNode payload) {
        admissionController.admitTask(com.platform.controlplane.security.TenantContext.getTenantId());
        TaskDefinition def = taskDefinitionRepository.findByIdAndTenantId(taskId, com.platform.controlplane.security.TenantContext.getTenantId()).orElseThrow();
        TaskDefinitionVersion ver = def.getCurrentVersion();
        if (ver == null) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("message", "Task definition has no active active version."));
        }

        String input = (payload != null && payload.has("input")) ? (payload.has("input") ? payload.get("input").asText() : null) : ver.getDefaultInput();

        TaskExecution exec = new TaskExecution(def.getNamespace(), ver, "MANUAL", getCurrentUser(), input);
        exec.setTenantId(com.platform.controlplane.security.TenantContext.getTenantId());
        exec = taskExecutionRepository.save(exec);
        taskStateMachine.transitionTo(exec, TaskExecution.TaskStatus.QUEUED, "USER", getCurrentUser(), "Manual Trigger", null);

        // Outbox event
        TaskDispatchMessage msg = new TaskDispatchMessage(
                exec.getId(),
                def.getNamespace().getTenantId(),
                def.getTaskKey(),
                ver.getVersionNumber(),
                exec.getAttemptNumber(),
                ver.getQueueKey()
        );
        outboxService.writeEvent("TASK_EXECUTION", exec.getId(), "TASK_DISPATCH", msg);

        auditEventRepository.save(new AuditEvent(def.getNamespace().getId(), getCurrentUser(), "TRIGGER", "TASK_EXECUTION", exec.getId(), "SUCCESS", "Manually triggered task run", null, null));
        return ResponseEntity.ok(Map.of("executionId", exec.getId(), "status", exec.getStatus()));
    }

    // --- WORKFLOWS API ---

    @GetMapping("/workflows")
    public ApiDtos.PaginatedResponse<WorkflowDefinition> getWorkflows(@RequestParam UUID namespaceId,
                                                 @RequestParam(defaultValue = "0") int page,
                                                 @RequestParam(defaultValue = "20") int size) {
        return ApiDtos.PaginatedResponse.fromPage(workflowDefinitionRepository.findByNamespaceIdAndArchived(namespaceId, false, PageRequest.of(page, size)));
    }

    @PreAuthorize("hasAnyRole(\'OPERATOR\', \'PLATFORM_ADMIN\')")

    @PostMapping("/workflows")
    @Transactional
    public ResponseEntity<WorkflowDefinition> createWorkflow(@RequestParam UUID namespaceId, @Valid @RequestBody ApiDtos.CreateWorkflowDto payload) {
        Namespace ns = namespaceRepository.findByIdAndTenantId(namespaceId, com.platform.controlplane.security.TenantContext.getTenantId()).orElseThrow();
        String workflowKey = payload.workflowKey;
        String name = payload.name;
        String desc = payload.description;

        if (workflowDefinitionRepository.findByNamespaceIdAndWorkflowKey(namespaceId, workflowKey).isPresent()) {
            return ResponseEntity.status(HttpStatus.CONFLICT).build();
        }

        WorkflowDefinition def = new WorkflowDefinition(ns, workflowKey, name, desc, getCurrentUser());
        def.setTenantId(com.platform.controlplane.security.TenantContext.getTenantId());
        WorkflowDefinition saved = workflowDefinitionRepository.save(def);

        auditEventRepository.save(new AuditEvent(namespaceId, getCurrentUser(), "CREATE", "WORKFLOW_DEFINITION", saved.getId(), "SUCCESS", "Created workflow " + workflowKey, null, null));
        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }

    public static class WorkflowDesignDto {
        public List<WorkflowNode> nodes;
        public List<WorkflowEdge> edges;
        public String failureStrategy; // FAIL_FAST / CONTINUE_INDEPENDENT_BRANCHES
    }

    @GetMapping("/workflows/{workflowId}/versions")
    public List<WorkflowDefinitionVersion> getWorkflowVersions(@PathVariable UUID workflowId) {
        return workflowDefinitionVersionRepository.findByWorkflowDefinitionIdOrderByVersionNumberDesc(workflowId);
    }

    @PreAuthorize("hasAnyRole('OPERATOR', 'PLATFORM_ADMIN')")

    @PostMapping("/workflows/{workflowId}/versions")
    @Transactional
    public ResponseEntity<?> createWorkflowVersion(@PathVariable UUID workflowId, 
                                                   @Valid @RequestBody WorkflowDesignDto dto) {
        admissionController.admitWorkflow(com.platform.controlplane.security.TenantContext.getTenantId());
        WorkflowDefinition def = workflowDefinitionRepository.findByIdAndTenantId(workflowId, com.platform.controlplane.security.TenantContext.getTenantId()).orElseThrow();

        // 1. Validation
        WorkflowValidationService.ValidationResult validation = validationService.validateDAG(dto.nodes, dto.edges);
        if (!validation.isValid()) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("message", validation.getErrorMessage()));
        }

        List<WorkflowDefinitionVersion> existing = workflowDefinitionVersionRepository.findByWorkflowDefinitionIdOrderByVersionNumberDesc(workflowId);
        int nextVersionNumber = existing.isEmpty() ? 1 : existing.get(0).getVersionNumber() + 1;

        WorkflowDefinitionVersion ver = new WorkflowDefinitionVersion();
        ver.setTenantId(com.platform.controlplane.security.TenantContext.getTenantId());
        ver.setWorkflowDefinition(def);
        ver.setVersionNumber(nextVersionNumber);
        ver.setFailureStrategy(WorkflowDefinitionVersion.FailureStrategy.valueOf(dto.failureStrategy));
        ver.setCreatedBy(getCurrentUser());
        ver.setPublished(true);

        WorkflowDefinitionVersion savedVer = workflowDefinitionVersionRepository.save(ver);

        // Map and save nodes & edges
        Map<String, WorkflowNode> keyNodeMap = new HashMap<>();
        for (WorkflowNode dtoNode : dto.nodes) {
            WorkflowNode node = new WorkflowNode();
            node.setTenantId(com.platform.controlplane.security.TenantContext.getTenantId());
            node.setWorkflowVersion(savedVer);
            node.setNodeKey(dtoNode.getNodeKey());
            node.setDisplayName(dtoNode.getDisplayName());
            node.setDependencyRule(dtoNode.getDependencyRule());
            node.setContinueOnFailure(dtoNode.isContinueOnFailure());
            node.setPositionX(dtoNode.getPositionX());
            node.setPositionY(dtoNode.getPositionY());
            
            // Map task def
            TaskDefinition taskDef = taskDefinitionRepository.findByIdAndTenantId(dtoNode.getTaskDefinition().getId(), com.platform.controlplane.security.TenantContext.getTenantId()).orElseThrow();
            node.setTaskDefinition(taskDef);
            
            WorkflowNode savedNode = workflowNodeRepository.save(node);
            keyNodeMap.put(dtoNode.getNodeKey(), savedNode);
        }

        for (WorkflowEdge dtoEdge : dto.edges) {
            WorkflowEdge edge = new WorkflowEdge();
            edge.setWorkflowVersion(savedVer);
            edge.setSourceNode(keyNodeMap.get(dtoEdge.getSourceNode().getNodeKey()));
            edge.setTargetNode(keyNodeMap.get(dtoEdge.getTargetNode().getNodeKey()));
            workflowEdgeRepository.save(edge);
        }

        def.setCurrentVersion(savedVer);
        workflowDefinitionRepository.save(def);

        auditEventRepository.save(new AuditEvent(def.getNamespace().getId(), getCurrentUser(), "PUBLISH_VERSION", "WORKFLOW_DEFINITION", workflowId, "SUCCESS", "Published workflow version " + nextVersionNumber, null, null));
        return ResponseEntity.status(HttpStatus.CREATED).body(savedVer);
    }

    @PreAuthorize("hasAnyRole('OPERATOR', 'PLATFORM_ADMIN')")
    @PatchMapping("/workflows/{workflowId}/versions/{versionId}/status")
    @Transactional
    public ResponseEntity<WorkflowDefinitionVersion> updateWorkflowVersionStatus(@PathVariable UUID workflowId, @PathVariable UUID versionId, @RequestParam String status) {
        WorkflowDefinitionVersion ver = workflowDefinitionVersionRepository.findById(versionId).orElseThrow();
        if (!ver.getWorkflowDefinition().getId().equals(workflowId)) return ResponseEntity.badRequest().build();
        
        ver.setStatus(WorkflowDefinitionVersion.VersionStatus.valueOf(status.toUpperCase()));
        if (ver.getStatus() == WorkflowDefinitionVersion.VersionStatus.ACTIVE) {
            ver.setPublished(true);
            WorkflowDefinition def = ver.getWorkflowDefinition();
            def.setCurrentVersion(ver);
            workflowDefinitionRepository.save(def);
        }
        
        return ResponseEntity.ok(workflowDefinitionVersionRepository.save(ver));
    }

    @PreAuthorize("hasAnyRole(\'OPERATOR\', \'PLATFORM_ADMIN\')")

    @PostMapping("/workflows/{workflowId}/executions")
    @Transactional
    public ResponseEntity<?> triggerWorkflow(@PathVariable UUID workflowId, 
                                             @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey,
                                             @RequestBody(required = false) JsonNode payload) {
        admissionController.admitWorkflow(com.platform.controlplane.security.TenantContext.getTenantId());
        
        if (idempotencyKey != null && !idempotencyKey.isEmpty()) {
            boolean acquired = idempotencyService.acquireIdempotency(idempotencyKey, com.platform.controlplane.security.TenantContext.getTenantId().toString(), 86400); // 24 hours
            if (!acquired) {
                Optional<WorkflowExecution> existing = workflowExecutionRepository.findByIdempotencyKeyAndTenantId(idempotencyKey, com.platform.controlplane.security.TenantContext.getTenantId());
                if (existing.isPresent()) {
                    return ResponseEntity.ok(DtoMapper.mapWorkflowDetails(existing.get()));
                } else {
                    return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("message", "Idempotency key is currently locked by an in-progress request."));
                }
            }
        }

        WorkflowDefinition def = workflowDefinitionRepository.findByIdAndTenantId(workflowId, com.platform.controlplane.security.TenantContext.getTenantId()).orElseThrow();
        WorkflowDefinitionVersion ver = def.getCurrentVersion();
        if (ver == null) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("message", "Workflow definition has no active active version."));
        }

        String input = (payload != null && payload.has("input")) ? (payload.has("input") ? payload.get("input").asText() : null) : ver.getDefaultInput();

        if (ver.getInputSchema() != null && !ver.getInputSchema().isEmpty() && input != null) {
            try {
                com.networknt.schema.JsonSchemaFactory factory = com.networknt.schema.JsonSchemaFactory.getInstance(com.networknt.schema.SpecVersion.VersionFlag.V7);
                com.networknt.schema.JsonSchema schema = factory.getSchema(ver.getInputSchema());
                com.fasterxml.jackson.databind.JsonNode inputNode = new com.fasterxml.jackson.databind.ObjectMapper().readTree(input);
                java.util.Set<com.networknt.schema.ValidationMessage> errors = schema.validate(inputNode);
                if (!errors.isEmpty()) {
                    List<String> errorMessages = errors.stream().map(com.networknt.schema.ValidationMessage::getMessage).collect(Collectors.toList());
                    return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("message", "Input payload failed schema validation", "errors", errorMessages));
                }
            } catch (Exception e) {
                return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("message", "Invalid input JSON or schema"));
            }
        }

        WorkflowExecution exec = new WorkflowExecution();
        exec.setTenantId(com.platform.controlplane.security.TenantContext.getTenantId());
        exec.setNamespace(def.getNamespace());
        exec.setWorkflowVersion(ver);
        exec.setTriggerType(WorkflowExecution.TriggerType.MANUAL);
        exec.setRequestedBy(getCurrentUser());
        exec.setInputPayload(input);
        exec.setIdempotencyKey(idempotencyKey);
        exec.setStatus(WorkflowStatus.CREATED);
        
        // Extract business metadata
        try {
            com.fasterxml.jackson.databind.JsonNode jsonNode = new com.fasterxml.jackson.databind.ObjectMapper().readTree(input);
            if (jsonNode.hasNonNull("orderId")) exec.setOrderId(jsonNode.get("orderId").asText());
            if (jsonNode.hasNonNull("sessionId")) exec.setSessionId(jsonNode.get("sessionId").asText());
            if (jsonNode.hasNonNull("customerId")) exec.setCustomerId(jsonNode.get("customerId").asText());
            if (jsonNode.hasNonNull("businessReferenceId")) exec.setBusinessReferenceId(jsonNode.get("businessReferenceId").asText());
            if (jsonNode.hasNonNull("businessReferenceType")) exec.setBusinessReferenceType(jsonNode.get("businessReferenceType").asText());
            exec.setSourceApplication(jsonNode.hasNonNull("sourceApplication") ? jsonNode.get("sourceApplication").asText() : "ShopSphere");
        } catch (Exception e) {}

        exec = workflowExecutionRepository.save(exec);

        workflowOrchestrator.startWorkflow(exec);

        auditEventRepository.save(new AuditEvent(def.getNamespace().getId(), getCurrentUser(), "TRIGGER", "WORKFLOW_EXECUTION", exec.getId(), "SUCCESS", "Manually triggered workflow run", null, null));
        return ResponseEntity.ok(Map.of("executionId", exec.getId(), "status", exec.getStatus()));
    }



    // --- EXECUTIONS HISTORY API ---

    @GetMapping("/task-executions")
    public ApiDtos.PaginatedResponse<ApiDtos.TaskExecutionSummary> getTaskExecutions(@RequestParam UUID namespaceId,
                                                 @RequestParam(defaultValue = "0") int page,
                                                 @RequestParam(defaultValue = "20") int size) {
        return ApiDtos.PaginatedResponse.fromPage(DtoMapper.mapTaskPage(taskExecutionRepository.findByNamespaceId(namespaceId, PageRequest.of(page, size, Sort.by("queuedAt").descending()))));
    }

    @GetMapping("/task-executions/{id}")
    public ResponseEntity<ApiDtos.TaskExecutionDetails> getTaskExecution(@PathVariable UUID id) {
        return taskExecutionRepository.findByIdAndTenantId(id, com.platform.controlplane.security.TenantContext.getTenantId())
                .map(DtoMapper::mapTaskDetails)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/task-executions/{id}/logs")
    public List<ExecutionLogChunk> getTaskLogs(@PathVariable UUID id) {
        return logChunkRepository.findByTaskExecutionIdOrderBySequenceNumberAsc(id);
    }

    @PreAuthorize("hasAnyRole('OPERATOR', 'PLATFORM_ADMIN')")
    @PostMapping("/task-executions/{id}/cancel")
    @Transactional
    public ResponseEntity<Void> cancelTask(@PathVariable UUID id) {
        TaskExecution exec = taskExecutionRepository.findByIdAndTenantId(id, com.platform.controlplane.security.TenantContext.getTenantId()).orElseThrow();
        if (exec.getStatus() == TaskExecution.TaskStatus.CREATED ||
            exec.getStatus() == TaskExecution.TaskStatus.QUEUED ||
            exec.getStatus() == TaskExecution.TaskStatus.DISPATCHED ||
            exec.getStatus() == TaskExecution.TaskStatus.CLAIMED ||
            exec.getStatus() == TaskExecution.TaskStatus.RUNNING) {
            
            taskStateMachine.transitionTo(exec, TaskExecution.TaskStatus.CANCEL_REQUESTED, "USER", getCurrentUser(), "User Cancellation", null);
            auditEventRepository.save(new AuditEvent(exec.getNamespace().getId(), getCurrentUser(), "CANCEL", "TASK_EXECUTION", id, "SUCCESS", "Requested cancellation for task run", null, null));
            return ResponseEntity.ok().build();
        }
        return ResponseEntity.badRequest().build();
    }

    @PreAuthorize("hasAnyRole('OPERATOR', 'PLATFORM_ADMIN')")
    @PostMapping("/task-executions/{id}/retry")
    @Transactional
    public ResponseEntity<Void> retryTask(@PathVariable UUID id) {
        TaskExecution exec = taskExecutionRepository.findByIdAndTenantId(id, com.platform.controlplane.security.TenantContext.getTenantId()).orElseThrow();
        if (exec.getStatus() == TaskExecution.TaskStatus.FAILED || exec.getStatus() == TaskExecution.TaskStatus.TIMED_OUT || exec.getStatus() == TaskExecution.TaskStatus.LOST || exec.getStatus() == TaskExecution.TaskStatus.CANCELLED) {
            exec = taskStateMachine.retryTransitionTo(exec, "USER", getCurrentUser(), "Manual Retry", null);

            TaskDispatchMessage msg = new TaskDispatchMessage(
                    exec.getId(),
                    exec.getTenantId(),
                    exec.getTaskVersion().getTaskDefinition().getTaskKey(),
                    exec.getTaskVersion().getVersionNumber(),
                    exec.getAttemptNumber(),
                    exec.getTaskVersion().getQueueKey()
            );
            outboxService.writeEvent("TASK_EXECUTION", exec.getId(), "TASK_DISPATCH", msg);

            if (exec.getWorkflowNodeExecution() != null) {
                WorkflowNodeExecution nodeExec = exec.getWorkflowNodeExecution();
                nodeExec.setAttemptCount(exec.getAttemptNumber());
                nodeStateMachine.transitionTo(nodeExec, NodeStatus.QUEUED, "USER", getCurrentUser(), "Manual Task Retry", null);
            }

            AuditEvent audit = new AuditEvent(exec.getNamespace().getId(), getCurrentUser(), "RETRY", "TASK_EXECUTION", id, "SUCCESS", "Manually retried task run", null, null);
            audit.setTenantId(exec.getTenantId());
            auditEventRepository.save(audit);
            return ResponseEntity.ok().build();
        }
        return ResponseEntity.badRequest().build();
    }

    @PreAuthorize("hasAnyRole('OPERATOR', 'PLATFORM_ADMIN')")
    @PostMapping("/task-executions/{id}/skip")
    @Transactional
    public ResponseEntity<Void> skipTask(@PathVariable UUID id) {
        TaskExecution exec = taskExecutionRepository.findByIdAndTenantId(id, com.platform.controlplane.security.TenantContext.getTenantId()).orElseThrow();
        if (exec.getStatus() == TaskExecution.TaskStatus.FAILED || exec.getStatus() == TaskExecution.TaskStatus.TIMED_OUT || exec.getStatus() == TaskExecution.TaskStatus.LOST) {
            taskStateMachine.skipTransitionTo(exec, "USER", getCurrentUser(), "User Skipped", null);

            if (exec.getWorkflowNodeExecution() != null) {
                WorkflowNodeExecution nodeExec = exec.getWorkflowNodeExecution();
                nodeStateMachine.transitionTo(nodeExec, NodeStatus.SUCCEEDED, "USER", getCurrentUser(), "Manually Skipped", null);
                if (exec.getWorkflowExecution() != null) {
                    workflowOrchestrator.advanceWorkflow(exec.getWorkflowExecution().getId());
                }
            }

            AuditEvent audit = new AuditEvent(exec.getNamespace().getId(), getCurrentUser(), "SKIP", "TASK_EXECUTION", id, "SUCCESS", "Manually skipped task run", null, null);
            audit.setTenantId(exec.getTenantId());
            auditEventRepository.save(audit);
            return ResponseEntity.ok().build();
        }
        return ResponseEntity.badRequest().build();
    }

    @PreAuthorize("hasAnyRole('OPERATOR', 'PLATFORM_ADMIN')")
    @PostMapping("/task-executions/{id}/replay")
    @Transactional
    public ResponseEntity<?> replayTask(@PathVariable UUID id) {
        TaskExecution original = taskExecutionRepository.findByIdAndTenantId(id, com.platform.controlplane.security.TenantContext.getTenantId()).orElseThrow();
        
        TaskExecution exec = new TaskExecution(original.getNamespace(), original.getTaskVersion(), "MANUAL_REPLAY", getCurrentUser(), original.getInputPayload());
        exec.setTenantId(original.getTenantId());
        exec.setBusinessReferenceId(original.getBusinessReferenceId());
        exec.setBusinessReferenceType(original.getBusinessReferenceType());
        exec.setOrderId(original.getOrderId());
        exec.setCustomerId(original.getCustomerId());
        
        exec = taskExecutionRepository.save(exec);
        taskStateMachine.transitionTo(exec, TaskExecution.TaskStatus.QUEUED, "USER", getCurrentUser(), "Manual Replay", null);

        TaskDispatchMessage msg = new TaskDispatchMessage(
                exec.getId(),
                exec.getTenantId(),
                exec.getTaskVersion().getTaskDefinition().getTaskKey(),
                exec.getTaskVersion().getVersionNumber(),
                exec.getAttemptNumber(),
                exec.getTaskVersion().getQueueKey()
        );
        outboxService.writeEvent("TASK_EXECUTION", exec.getId(), "TASK_DISPATCH", msg);

        auditEventRepository.save(new AuditEvent(exec.getNamespace().getId(), getCurrentUser(), "REPLAY", "TASK_EXECUTION", exec.getId(), "SUCCESS", "Manually replayed task run from " + original.getId(), null, null));
        return ResponseEntity.ok(Map.of("executionId", exec.getId(), "status", exec.getStatus()));
    }

    @GetMapping("/workflow-executions")
    public ApiDtos.PaginatedResponse<ApiDtos.WorkflowExecutionSummary> getWorkflowExecutions(@RequestParam UUID namespaceId,
                                                         @RequestParam(defaultValue = "0") int page,
                                                         @RequestParam(defaultValue = "20") int size) {
        return ApiDtos.PaginatedResponse.fromPage(DtoMapper.mapWorkflowPage(workflowExecutionRepository.findByNamespaceId(namespaceId, PageRequest.of(page, size, Sort.by("createdAt").descending()))));
    }

    @GetMapping("/workflow-executions/{id}")
    public ResponseEntity<ApiDtos.WorkflowExecutionDetails> getWorkflowExecution(@PathVariable UUID id) {
        return workflowExecutionRepository.findByIdAndTenantId(id, com.platform.controlplane.security.TenantContext.getTenantId())
                .map(DtoMapper::mapWorkflowDetails)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/workflow-executions/{id}/graph")
    public ResponseEntity<?> getWorkflowGraph(@PathVariable UUID id) {
        WorkflowExecution exec = workflowExecutionRepository.findByIdAndTenantId(id, com.platform.controlplane.security.TenantContext.getTenantId()).orElseThrow();
        List<WorkflowNodeExecution> nodeExecs = workflowNodeExecutionRepository.findByWorkflowExecutionId(id);
        
        List<Map<String, Object>> nodes = new ArrayList<>();
        for (WorkflowNodeExecution ne : nodeExecs) {
            Map<String, Object> nodeMap = new HashMap<>();
            nodeMap.put("id", ne.getId());
            nodeMap.put("status", ne.getStatus());
            nodeMap.put("taskExecutionId", ne.getLatestTaskExecution() != null ? ne.getLatestTaskExecution().getId() : null);
            nodeMap.put("workerId", ne.getWorkerId());
            nodeMap.put("node", ne.getWorkflowNode());
            nodeMap.put("createdAt", ne.getReadyAt() != null ? ne.getReadyAt() : null);
            nodeMap.put("startedAt", ne.getStartedAt());
            nodeMap.put("completedAt", ne.getFinishedAt());
            nodeMap.put("context", Map.of(
                "attemptCount", ne.getAttemptCount(),
                "failedAt", ne.getFailedAt() != null ? ne.getFailedAt() : "",
                "failureMessage", ne.getFailureMessage() != null ? ne.getFailureMessage() : ""
            ));
            nodes.add(nodeMap);
        }

        List<WorkflowEdge> edges = workflowEdgeRepository.findByWorkflowVersionId(exec.getWorkflowVersion().getId());
        List<Map<String, Object>> edgesResponse = new ArrayList<>();
        for (WorkflowEdge e : edges) {
            edgesResponse.add(Map.of(
                "id", e.getId(),
                "sourceNodeId", e.getSourceNode().getId(),
                "targetNodeId", e.getTargetNode().getId()
            ));
        }

        List<ApiDtos.TaskExecutionSummary> taskExecutions = taskExecutionRepository.findByWorkflowExecutionIdOrderByQueuedAtAsc(id)
                .stream()
                .map(DtoMapper::mapTaskSummary)
                .collect(Collectors.toList());

        return ResponseEntity.ok(Map.of(
            "execution", DtoMapper.mapWorkflowDetails(exec),
            "nodes", nodes,
            "edges", edgesResponse,
            "taskExecutions", taskExecutions
        ));
    }

    @PreAuthorize("hasAnyRole('OPERATOR', 'PLATFORM_ADMIN')")
    @DeleteMapping("/workflows/executions/{executionId}")
    public ResponseEntity<Void> cancelWorkflow(@PathVariable UUID executionId, @RequestParam(required = false, defaultValue = "User requested cancellation") String reason) {
        workflowExecutionRepository.findByIdAndTenantId(executionId, com.platform.controlplane.security.TenantContext.getTenantId()).orElseThrow();
        workflowOrchestrator.cancelWorkflow(executionId, reason, getCurrentUser());
        return ResponseEntity.noContent().build();
    }

    @PreAuthorize("hasAnyRole(\'OPERATOR\', \'PLATFORM_ADMIN\')")

    @PostMapping("/workflow-executions/{id}/cancel")
    @Transactional
    public ResponseEntity<Void> cancelWorkflow(@PathVariable UUID id) {
        WorkflowExecution exec = workflowExecutionRepository.findByIdAndTenantId(id, com.platform.controlplane.security.TenantContext.getTenantId()).orElseThrow();
        if (exec.getStatus() == WorkflowStatus.CREATED || exec.getStatus() == WorkflowStatus.RUNNING) {
            workflowStateMachine.transitionTo(exec, WorkflowStatus.CANCELLED, "USER", getCurrentUser(), "User Cancellation", null);

            // Terminate children
            List<WorkflowNodeExecution> nodeExecs = workflowNodeExecutionRepository.findByWorkflowExecutionId(id);
            for (WorkflowNodeExecution nodeNe : nodeExecs) {
                if (nodeNe.getStatus() == NodeStatus.RUNNING || nodeNe.getStatus() == NodeStatus.QUEUED || nodeNe.getStatus() == NodeStatus.READY) {
                    nodeNe.setStatus(NodeStatus.CANCELLED);
                    workflowNodeExecutionRepository.save(nodeNe);
                    TaskExecution t = nodeNe.getLatestTaskExecution();
                    if (t != null && !isTerminal(t.getStatus())) {
                        taskStateMachine.transitionTo(t, TaskExecution.TaskStatus.CANCEL_REQUESTED, "USER", getCurrentUser(), "Workflow Cancelled", null);
                    }
                }
            }

            auditEventRepository.save(new AuditEvent(exec.getNamespace().getId(), getCurrentUser(), "CANCEL", "WORKFLOW_EXECUTION", id, "SUCCESS", "Requested cancellation for workflow run", null, null));
            return ResponseEntity.ok().build();
        }
        return ResponseEntity.badRequest().build();
    }

    @PreAuthorize("hasAnyRole('OPERATOR', 'PLATFORM_ADMIN')")
    @PostMapping("/workflow-executions/{id}/pause")
    @Transactional
    public ResponseEntity<Void> pauseWorkflow(@PathVariable UUID id) {
        WorkflowExecution exec = workflowExecutionRepository.findByIdAndTenantId(id, com.platform.controlplane.security.TenantContext.getTenantId()).orElseThrow();
        if (exec.getStatus() == WorkflowStatus.RUNNING) {
            workflowStateMachine.transitionTo(exec, WorkflowStatus.PAUSED, "USER", getCurrentUser(), "User Paused", null);
            auditEventRepository.save(new AuditEvent(exec.getNamespace().getId(), getCurrentUser(), "PAUSE", "WORKFLOW_EXECUTION", id, "SUCCESS", "Paused workflow run", null, null));
            return ResponseEntity.ok().build();
        }
        return ResponseEntity.badRequest().build();
    }

    @PreAuthorize("hasAnyRole('OPERATOR', 'PLATFORM_ADMIN')")
    @PostMapping("/workflow-executions/{id}/resume")
    @Transactional
    public ResponseEntity<Void> resumeWorkflow(@PathVariable UUID id) {
        WorkflowExecution exec = workflowExecutionRepository.findByIdAndTenantId(id, com.platform.controlplane.security.TenantContext.getTenantId()).orElseThrow();
        if (exec.getStatus() == WorkflowStatus.PAUSED) {
            workflowStateMachine.transitionTo(exec, WorkflowStatus.RESUMING, "USER", getCurrentUser(), "User Resumed", null);
            workflowOrchestrator.advanceWorkflow(exec.getId());
            auditEventRepository.save(new AuditEvent(exec.getNamespace().getId(), getCurrentUser(), "RESUME", "WORKFLOW_EXECUTION", id, "SUCCESS", "Resumed workflow run", null, null));
            return ResponseEntity.ok().build();
        }
        return ResponseEntity.badRequest().build();
    }

    @PreAuthorize("hasAnyRole('OPERATOR', 'PLATFORM_ADMIN')")
    @PostMapping("/workflow-executions/{id}/replay")
    @Transactional
    public ResponseEntity<?> replayWorkflow(@PathVariable UUID id) {
        WorkflowExecution original = workflowExecutionRepository.findByIdAndTenantId(id, com.platform.controlplane.security.TenantContext.getTenantId()).orElseThrow();
        
        WorkflowExecution exec = new WorkflowExecution();
        exec.setTenantId(original.getTenantId());
        exec.setNamespace(original.getNamespace());
        exec.setWorkflowVersion(original.getWorkflowVersion());
        exec.setTriggerType(WorkflowExecution.TriggerType.RETRY);
        exec.setRequestedBy(getCurrentUser());
        exec.setInputPayload(original.getInputPayload());
        exec.setStatus(WorkflowStatus.CREATED);
        exec.setReplayOfExecutionId(original.getId());
        exec.setBusinessReferenceId(original.getBusinessReferenceId());
        exec.setBusinessReferenceType(original.getBusinessReferenceType());
        exec.setOrderId(original.getOrderId());
        exec.setCustomerId(original.getCustomerId());
        exec.setSessionId(original.getSessionId());
        
        exec = workflowExecutionRepository.save(exec);

        workflowOrchestrator.startWorkflow(exec);

        auditEventRepository.save(new AuditEvent(exec.getNamespace().getId(), getCurrentUser(), "REPLAY", "WORKFLOW_EXECUTION", exec.getId(), "SUCCESS", "Manually replayed workflow run from " + original.getId(), null, null));
        return ResponseEntity.ok(Map.of("executionId", exec.getId(), "status", exec.getStatus()));
    }

    private boolean isTerminal(TaskExecution.TaskStatus status) {
        return status == TaskExecution.TaskStatus.SUCCEEDED || status == TaskExecution.TaskStatus.FAILED || 
               status == TaskExecution.TaskStatus.CANCELLED || status == TaskExecution.TaskStatus.TIMED_OUT || 
               status == TaskExecution.TaskStatus.LOST;
    }

    // --- WORKERS API ---

    @GetMapping("/workers")
    public ApiDtos.PaginatedResponse<ApiDtos.WorkerDto> getWorkers(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size) {
        org.springframework.data.domain.Page<Worker> workerPage = workerRepository.findAll(
                org.springframework.data.domain.PageRequest.of(page, size, org.springframework.data.domain.Sort.by("registeredAt").descending()));
        
        return ApiDtos.PaginatedResponse.fromPage(workerPage.map(DtoMapper::mapWorker));
    }

    @PreAuthorize("hasAnyRole(\'OPERATOR\', \'PLATFORM_ADMIN\')")

    @PostMapping("/workers/{id}/drain")
    @Transactional
    public ResponseEntity<Void> drainWorker(@PathVariable UUID id) {
        UUID tenantId = com.platform.controlplane.security.TenantContext.getTenantId();
        Worker worker = workerRepository.findByIdAndTenantId(id, tenantId).orElseThrow();
        worker.setStatus(Worker.WorkerStatus.DRAINING);
        workerRepository.save(worker);

        AuditEvent audit = new AuditEvent(null, getCurrentUser(), "DRAIN", "WORKER", id, "SUCCESS", "Drained worker " + worker.getWorkerKey(), null, null);
        audit.setTenantId(tenantId);
        auditEventRepository.save(audit);
        return ResponseEntity.ok().build();
    }

    @PreAuthorize("hasAnyRole('OPERATOR', 'PLATFORM_ADMIN')")
    @PostMapping("/workers/{id}/activate")
    @Transactional
    public ResponseEntity<Void> activateWorker(@PathVariable UUID id) {
        UUID tenantId = com.platform.controlplane.security.TenantContext.getTenantId();
        Worker worker = workerRepository.findByIdAndTenantId(id, tenantId).orElseThrow();
        worker.setStatus(Worker.WorkerStatus.IDLE);
        workerRepository.save(worker);

        AuditEvent audit = new AuditEvent(null, getCurrentUser(), "ACTIVATE", "WORKER", id, "SUCCESS", "Activated worker " + worker.getWorkerKey(), null, null);
        audit.setTenantId(tenantId);
        auditEventRepository.save(audit);
        return ResponseEntity.ok().build();
    }

    // --- DASHBOARD API ---

    @GetMapping("/dashboard/summary")
    public ResponseEntity<?> getDashboardSummary(@RequestParam UUID namespaceId) {
        return ResponseEntity.ok(dashboardProjectionService.getDashboardSummary());
    }

    @GetMapping("/dashboard/workers/{id}/utilization")
    public ResponseEntity<?> getWorkerUtilization(@PathVariable UUID id) {
        return ResponseEntity.ok(workerUtilizationHistoryRepository.findByWorkerIdOrderByRecordedAtDesc(id));
    }
}
