package com.platform.workeragent.providers;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;

import java.util.Iterator;
import java.util.Map;
import java.util.Set;

public class LogScrubber {
    private static final Set<String> SENSITIVE_KEYS = Set.of(
            "password", "token", "accesstoken", "secret", "creditcard", "cvv",
            "cardnumber", "address", "phone", "email", "ssn", "pin"
    );

    private static final ObjectMapper MAPPER = new ObjectMapper();

    public static String scrub(Object data) {
        if (data == null) return null;
        try {
            JsonNode node = MAPPER.valueToTree(data);
            scrubNode(node);
            return MAPPER.writeValueAsString(node);
        } catch (JsonProcessingException e) {
            return "{\"error\":\"failed_to_scrub_log\"}";
        }
    }

    private static void scrubNode(JsonNode node) {
        if (node.isObject()) {
            ObjectNode obj = (ObjectNode) node;
            Iterator<Map.Entry<String, JsonNode>> fields = obj.fields();
            while (fields.hasNext()) {
                Map.Entry<String, JsonNode> field = fields.next();
                String key = field.getKey().toLowerCase();
                boolean isSensitive = SENSITIVE_KEYS.stream().anyMatch(key::contains);
                if (isSensitive) {
                    obj.put(field.getKey(), "***REDACTED***");
                } else {
                    scrubNode(field.getValue());
                }
            }
        } else if (node.isArray()) {
            for (JsonNode child : node) {
                scrubNode(child);
            }
        }
    }
}
