package com.platform.workeragent.service;

import com.platform.workeragent.client.ControlPlaneClient.LogChunkDto;
import org.springframework.stereotype.Service;

import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class TaskLogBufferService {

    private final Map<UUID, List<LogChunkDto>> logBuffers = new ConcurrentHashMap<>();
    private final Map<UUID, Long> sequenceTracker = new ConcurrentHashMap<>();

    public void initializeBuffer(UUID executionId) {
        logBuffers.put(executionId, Collections.synchronizedList(new ArrayList<>()));
        sequenceTracker.put(executionId, 0L);
    }

    public void bufferLog(UUID executionId, String stream, String content) {
        List<LogChunkDto> buffer = logBuffers.get(executionId);
        if (buffer != null) {
            LogChunkDto chunk = new LogChunkDto();
            chunk.stream = stream;
            chunk.content = content;
            chunk.sequenceNumber = sequenceTracker.merge(executionId, 1L, Long::sum);
            buffer.add(chunk);
        }
    }

    public List<LogChunkDto> flush(UUID executionId) {
        List<LogChunkDto> buffer = logBuffers.get(executionId);
        if (buffer == null || buffer.isEmpty()) {
            return Collections.emptyList();
        }
        synchronized (buffer) {
            List<LogChunkDto> copy = new ArrayList<>(buffer);
            buffer.clear();
            return copy;
        }
    }

    public void prependLogs(UUID executionId, List<LogChunkDto> logs) {
        List<LogChunkDto> buffer = logBuffers.get(executionId);
        if (buffer != null) {
            synchronized (buffer) {
                buffer.addAll(0, logs);
            }
        }
    }

    public void clearBuffer(UUID executionId) {
        logBuffers.remove(executionId);
        sequenceTracker.remove(executionId);
    }
}
