package com.platform.controlplane.service;

import com.platform.controlplane.domain.IncidentTimelineEvent;
import com.platform.controlplane.domain.PlatformAlert;
import com.platform.controlplane.dto.DependencyMapDTO;
import com.platform.controlplane.dto.LogEntryDTO;
import com.platform.controlplane.dto.RcaResultDTO;
import com.platform.controlplane.repository.IncidentTimelineEventRepository;
import com.platform.controlplane.repository.PlatformAlertRepository;
import com.platform.controlplane.repository.WorkerRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.sql.Timestamp;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;

@Service
public class ObservabilityService {

    private static final Logger log = LoggerFactory.getLogger(ObservabilityService.class);

    private final JdbcTemplate jdbcTemplate;
    private final PlatformAlertRepository alertRepository;
    private final IncidentTimelineEventRepository timelineRepository;
    private final WorkerRepository workerRepository;

    @Autowired
    public ObservabilityService(JdbcTemplate jdbcTemplate,
                                PlatformAlertRepository alertRepository,
                                IncidentTimelineEventRepository timelineRepository,
                                WorkerRepository workerRepository) {
        this.jdbcTemplate = jdbcTemplate;
        this.alertRepository = alertRepository;
        this.timelineRepository = timelineRepository;
        this.workerRepository = workerRepository;
    }

    public ObservabilityService() {
        this.jdbcTemplate = null;
        this.alertRepository = null;
        this.timelineRepository = null;
        this.workerRepository = null;
    }

    public DependencyMapDTO getDependencyMap(String tenantId) {
        String dbStatus = "UNKNOWN";
        if (jdbcTemplate != null) {
            try {
                jdbcTemplate.queryForObject("SELECT 1", Integer.class);
                dbStatus = "HEALTHY";
            } catch (Exception e) {
                dbStatus = "DEGRADED";
            }
        }
        String workerStatus = "UNKNOWN";
        if (workerRepository != null) {
            long online = workerRepository.count() > 0 ? 1L : 0L;
            workerStatus = online > 0 ? "HEALTHY" : "DEGRADED";
        }

        DependencyMapDTO map = new DependencyMapDTO();
        DependencyMapDTO.Node shopSphere = new DependencyMapDTO.Node("shopsphere", "ShopSphere UI", "frontend", "HEALTHY");
        DependencyMapDTO.Node backend = new DependencyMapDTO.Node("backend", "Node.js Backend", "api", "HEALTHY");
        DependencyMapDTO.Node controlPlane = new DependencyMapDTO.Node("control-plane", "Orchestrator Control Plane", "service", "HEALTHY");
        DependencyMapDTO.Node postgres = new DependencyMapDTO.Node("postgres", "PostgreSQL", "database", dbStatus);
        DependencyMapDTO.Node redis = new DependencyMapDTO.Node("redis", "Redis Cache", "cache", "HEALTHY");
        DependencyMapDTO.Node rabbitmq = new DependencyMapDTO.Node("rabbitmq", "RabbitMQ", "queue", "HEALTHY");
        DependencyMapDTO.Node minio = new DependencyMapDTO.Node("minio", "MinIO Storage", "storage", "HEALTHY");
        DependencyMapDTO.Node workers = new DependencyMapDTO.Node("workers", "Java Workers", "compute", workerStatus);

        map.setNodes(List.of(shopSphere, backend, controlPlane, postgres, redis, rabbitmq, minio, workers));
        map.setEdges(List.of(
            new DependencyMapDTO.Edge("shopsphere", "backend", "HTTPS", "HEALTHY"),
            new DependencyMapDTO.Edge("backend", "control-plane", "HTTP", "HEALTHY"),
            new DependencyMapDTO.Edge("control-plane", "postgres", "JDBC", dbStatus),
            new DependencyMapDTO.Edge("control-plane", "redis", "RESP", "HEALTHY"),
            new DependencyMapDTO.Edge("control-plane", "rabbitmq", "AMQP", "HEALTHY"),
            new DependencyMapDTO.Edge("workers", "rabbitmq", "AMQP", workerStatus),
            new DependencyMapDTO.Edge("workers", "minio", "S3", "HEALTHY"),
            new DependencyMapDTO.Edge("workers", "backend", "HTTPS", workerStatus)
        ));

        return map;
    }

    public List<LogEntryDTO> searchLogs(String tenantId, String query, String service, String level,
                                        OffsetDateTime from, OffsetDateTime to) {
        List<LogEntryDTO> logs = new ArrayList<>();
        if (jdbcTemplate == null) {
            return logs;
        }

        try {
            UUID tenantUuid = UUID.fromString(tenantId);
            StringBuilder sql = new StringBuilder(
                "SELECT c.id, c.created_at, c.stream, t.source_application, c.content " +
                "FROM execution_log_chunks c " +
                "JOIN task_executions t ON c.task_execution_id = t.id " +
                "WHERE t.tenant_id = ?"
            );
            List<Object> params = new ArrayList<>();
            params.add(tenantUuid);

            if (query != null && !query.isBlank()) {
                sql.append(" AND LOWER(c.content) LIKE ?");
                params.add("%" + query.toLowerCase() + "%");
            }
            if (level != null && !level.isBlank()) {
                sql.append(" AND UPPER(c.stream) = ?");
                params.add(level.trim().toUpperCase());
            }
            if (from != null) {
                sql.append(" AND c.created_at >= ?");
                params.add(from);
            }
            if (to != null) {
                sql.append(" AND c.created_at <= ?");
                params.add(to);
            }
            sql.append(" ORDER BY c.created_at DESC LIMIT 100");

            for (Map<String, Object> row : jdbcTemplate.queryForList(sql.toString(), params.toArray())) {
                String stream = Objects.toString(row.get("stream"), "INFO");
                String mappedLevel = "STDERR".equalsIgnoreCase(stream) ? "ERROR" : stream;
                String svc = Objects.toString(row.get("source_application"), "worker-agent");
                if (service != null && !service.isBlank() && !svc.toLowerCase().contains(service.toLowerCase())) {
                    continue;
                }
                logs.add(new LogEntryDTO(
                        Objects.toString(row.get("id"), UUID.randomUUID().toString()),
                        toOffsetDateTime(row.get("created_at")),
                        mappedLevel,
                        svc,
                        Objects.toString(row.get("content"), "")
                ));
            }
        } catch (Exception e) {
            log.warn("Failed reading execution log chunks, falling back to audit log query: {}", e.getMessage());
        }

        if (logs.isEmpty()) {
            try {
                UUID tenantUuid = UUID.fromString(tenantId);
                List<Map<String, Object>> audits = jdbcTemplate.queryForList(
                        "SELECT id, created_at, outcome, entity_type, action, details FROM audit_events WHERE tenant_id = ? ORDER BY created_at DESC LIMIT 50",
                        tenantUuid
                );
                for (Map<String, Object> a : audits) {
                    String details = Objects.toString(a.get("action"), "EVENT") + ": " + Objects.toString(a.get("details"), "");
                    if (query != null && !query.isBlank() && !details.toLowerCase().contains(query.toLowerCase())) {
                        continue;
                    }
                    logs.add(new LogEntryDTO(
                            Objects.toString(a.get("id"), UUID.randomUUID().toString()),
                            toOffsetDateTime(a.get("created_at")),
                            "SUCCESS".equalsIgnoreCase(Objects.toString(a.get("outcome"), "INFO")) ? "INFO" : "WARN",
                            "control-plane",
                            details
                    ));
                }
            } catch (Exception ignored) {
                log.debug("Audit event fallback returned empty: {}", ignored.getMessage());
            }
        }

        return logs;
    }

    public RcaResultDTO analyzeRootCause(String tenantId, UUID incidentId) {
        RcaResultDTO rca = new RcaResultDTO();
        RcaResultDTO.Timeline timeline = new RcaResultDTO.Timeline();
        List<String> factors = new ArrayList<>();

        PlatformAlert alert = alertRepository != null ? alertRepository.findById(incidentId).orElse(null) : null;
        if (alert != null) {
            String rootCause = (alert.getErrorDetails() != null && !alert.getErrorDetails().isBlank())
                    ? alert.getErrorDetails()
                    : alert.getTitle();
            rca.setRootCause(rootCause);
            rca.setConfidence(alert.getErrorDetails() != null ? 90.0 : 75.0);
            factors.add("Alert Source: " + alert.getSource());
            factors.add("Severity: " + alert.getSeverity());
            if (alert.getRelatedResourceId() != null) {
                factors.add("Related Resource: " + alert.getRelatedResourceId());
            }
            if (timelineRepository != null) {
                List<IncidentTimelineEvent> events = timelineRepository.findByIncidentIdOrderByTimestampAsc(incidentId);
                for (IncidentTimelineEvent ev : events) {
                    timeline.addEvent(ev.getTimestamp(), ev.getEventType() + ": " + ev.getMessage());
                }
            }
        } else {
            rca.setRootCause("No matching incident record found");
            rca.setConfidence(0.0);
        }

        if (timeline.getEvents().isEmpty()) {
            timeline.addEvent(OffsetDateTime.now(), "RCA inspection executed for incident " + incidentId);
        }
        rca.setContributingFactors(factors);
        rca.setTimeline(timeline);
        return rca;
    }

    private OffsetDateTime toOffsetDateTime(Object value) {
        if (value instanceof OffsetDateTime odt) {
            return odt;
        }
        if (value instanceof Timestamp ts) {
            return ts.toInstant().atOffset(ZoneOffset.UTC);
        }
        return OffsetDateTime.now();
    }
}
