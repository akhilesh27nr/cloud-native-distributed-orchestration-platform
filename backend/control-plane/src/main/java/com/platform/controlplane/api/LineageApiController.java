package com.platform.controlplane.api;

import com.platform.controlplane.domain.WorkflowExecution;
import com.platform.controlplane.repository.WorkflowExecutionRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.*;

@RestController
@RequestMapping("/api/v1/lineage")
@PreAuthorize("hasAnyRole('OPERATOR', 'PLATFORM_ADMIN')")
public class LineageApiController {

    private final WorkflowExecutionRepository executionRepository;

    public LineageApiController(WorkflowExecutionRepository executionRepository) {
        this.executionRepository = executionRepository;
    }

    @GetMapping("/trace")
    public ResponseEntity<Map<String, Object>> getTraceLineage(
            @RequestParam(required = false) String orderId,
            @RequestParam(required = false) UUID workflowId) {
            
        WorkflowExecution target = null;

        if (workflowId != null) {
            target = executionRepository.findById(workflowId).orElse(null);
        } else if (orderId != null) {
            // Find execution by orderId (using a fallback approach since no direct finder exists)
            target = executionRepository.findAll().stream()
                .filter(w -> orderId.equals(w.getOrderId()) || orderId.equals(w.getBusinessReferenceId()))
                .findFirst().orElse(null);
        }

        if (target == null) {
            return ResponseEntity.notFound().build();
        }

        Map<String, Object> graph = new LinkedHashMap<>();
        List<Map<String, Object>> nodes = new ArrayList<>();
        List<Map<String, Object>> edges = new ArrayList<>();

        // Helper to add node
        java.util.function.BiConsumer<String, String> addNode = (id, type) -> {
            if (id != null && !id.isEmpty()) {
                nodes.add(Map.of("id", id, "type", type, "label", type + ": " + id));
            }
        };
        // Helper to add edge
        java.util.function.BiConsumer<String, String> addEdge = (src, dest) -> {
            if (src != null && !src.isEmpty() && dest != null && !dest.isEmpty()) {
                edges.add(Map.of("source", src, "target", dest));
            }
        };

        // Add observed entities
        addNode.accept(target.getCustomerId(), "Customer");
        addNode.accept(target.getSessionId(), "Session");
        addNode.accept(target.getOrderId(), "Order");
        addNode.accept(target.getId().toString(), "WorkflowExecution");
        addNode.accept(target.getPackageId(), "Package");
        addNode.accept(target.getTrackingId(), "Delivery");

        // Define edges (Customer -> Session -> Order -> Workflow -> Package -> Delivery)
        addEdge.accept(target.getCustomerId(), target.getSessionId());
        addEdge.accept(target.getSessionId(), target.getOrderId());
        addEdge.accept(target.getOrderId(), target.getId().toString());
        addEdge.accept(target.getId().toString(), target.getPackageId());
        addEdge.accept(target.getPackageId(), target.getTrackingId());

        graph.put("nodes", nodes);
        graph.put("edges", edges);

        return ResponseEntity.ok(graph);
    }
}
