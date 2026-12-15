package com.platform.controlplane.orchestrator;

import com.platform.controlplane.domain.WorkflowEdge;
import com.platform.controlplane.domain.WorkflowNode;
import org.springframework.stereotype.Service;

import java.util.*;

@Service
public class WorkflowValidationService {

    public static class ValidationResult {
        private final boolean valid;
        private final String errorMessage;

        public ValidationResult(boolean valid, String errorMessage) {
            this.valid = valid;
            this.errorMessage = errorMessage;
        }

        public boolean isValid() {
            return valid;
        }

        public String getErrorMessage() {
            return errorMessage;
        }
    }

    public ValidationResult validateDAG(List<WorkflowNode> nodes, List<WorkflowEdge> edges) {
        if (nodes == null || nodes.isEmpty()) {
            return new ValidationResult(false, "Workflow must contain at least one node");
        }

        // Build node validation set
        Set<UUID> nodeIds = new HashSet<>();
        Map<UUID, String> nodeKeyMap = new HashMap<>();
        for (WorkflowNode node : nodes) {
            nodeIds.add(node.getId());
            nodeKeyMap.put(node.getId(), node.getNodeKey());
        }

        // Build adjacency list for DFS
        Map<UUID, List<UUID>> adjList = new HashMap<>();
        for (WorkflowNode node : nodes) {
            adjList.put(node.getId(), new ArrayList<>());
        }

        for (WorkflowEdge edge : edges) {
            UUID source = edge.getSourceNode().getId();
            UUID target = edge.getTargetNode().getId();

            if (!nodeIds.contains(source)) {
                return new ValidationResult(false, "Edge references non-existent source node ID: " + source);
            }
            if (!nodeIds.contains(target)) {
                return new ValidationResult(false, "Edge references non-existent target node ID: " + target);
            }

            adjList.get(source).add(target);
        }

        // Detect cycles using DFS (coloring algorithm)
        // 0: Unvisited, 1: Visiting, 2: Visited
        Map<UUID, Integer> state = new HashMap<>();
        for (UUID nodeId : nodeIds) {
            state.put(nodeId, 0);
        }

        for (UUID nodeId : nodeIds) {
            if (state.get(nodeId) == 0) {
                if (hasCycle(nodeId, adjList, state)) {
                    return new ValidationResult(false, "Cycle detected in workflow definition DAG");
                }
            }
        }

        return new ValidationResult(true, null);
    }

    private boolean hasCycle(UUID u, Map<UUID, List<UUID>> adjList, Map<UUID, Integer> state) {
        state.put(u, 1); // Mark as visiting

        for (UUID v : adjList.getOrDefault(u, Collections.emptyList())) {
            int vState = state.getOrDefault(v, 0);
            if (vState == 1) {
                return true; // Back-edge found -> cycle detected
            }
            if (vState == 0) {
                if (hasCycle(v, adjList, state)) {
                    return true;
                }
            }
        }

        state.put(u, 2); // Mark as visited
        return false;
    }
}
