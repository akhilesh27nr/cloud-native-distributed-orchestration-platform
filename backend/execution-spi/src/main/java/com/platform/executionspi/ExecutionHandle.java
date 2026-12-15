package com.platform.executionspi;

import java.util.HashMap;
import java.util.Map;

public class ExecutionHandle {
    private String id;
    private Map<String, String> metadata = new HashMap<>();

    public ExecutionHandle() {}

    public ExecutionHandle(String id) {
        this.id = id;
    }

    public ExecutionHandle(String id, Map<String, String> metadata) {
        this.id = id;
        this.metadata = metadata;
    }

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public Map<String, String> getMetadata() {
        return metadata;
    }

    public void setMetadata(Map<String, String> metadata) {
        this.metadata = metadata;
    }
}
