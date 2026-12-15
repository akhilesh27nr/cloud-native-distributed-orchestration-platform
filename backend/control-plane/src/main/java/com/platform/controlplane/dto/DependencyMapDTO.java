package com.platform.controlplane.dto;

import java.util.List;

public class DependencyMapDTO {
    private List<Node> nodes;
    private List<Edge> edges;

    public List<Node> getNodes() { return nodes; }
    public void setNodes(List<Node> nodes) { this.nodes = nodes; }
    
    public List<Edge> getEdges() { return edges; }
    public void setEdges(List<Edge> edges) { this.edges = edges; }

    public static class Node {
        private String id;
        private String label;
        private String type;
        private String status;

        public Node(String id, String label, String type, String status) {
            this.id = id;
            this.label = label;
            this.type = type;
            this.status = status;
        }

        public String getId() { return id; }
        public void setId(String id) { this.id = id; }
        public String getLabel() { return label; }
        public void setLabel(String label) { this.label = label; }
        public String getType() { return type; }
        public void setType(String type) { this.type = type; }
        public String getStatus() { return status; }
        public void setStatus(String status) { this.status = status; }
    }

    public static class Edge {
        private String source;
        private String target;
        private String label;
        private String status;

        public Edge(String source, String target, String label, String status) {
            this.source = source;
            this.target = target;
            this.label = label;
            this.status = status;
        }

        public String getSource() { return source; }
        public void setSource(String source) { this.source = source; }
        public String getTarget() { return target; }
        public void setTarget(String target) { this.target = target; }
        public String getLabel() { return label; }
        public void setLabel(String label) { this.label = label; }
        public String getStatus() { return status; }
        public void setStatus(String status) { this.status = status; }
    }
}
