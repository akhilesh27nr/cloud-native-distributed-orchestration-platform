package com.platform.controlplane.api;

import com.platform.controlplane.domain.OutboxMessage;
import com.platform.controlplane.repository.OutboxMessageRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.OffsetDateTime;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/outbox")
@PreAuthorize("hasAnyRole('OPERATOR', 'PLATFORM_ADMIN')")
public class OutboxApiController {

    private final OutboxMessageRepository outboxRepository;

    public OutboxApiController(OutboxMessageRepository outboxRepository) {
        this.outboxRepository = outboxRepository;
    }

    @GetMapping("/failed")
    public Page<OutboxMessage> getFailedMessages(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size) {
        return outboxRepository.findByStatus(OutboxMessage.OutboxStatus.FAILED, 
                PageRequest.of(page, size, Sort.by("createdAt").descending()));
    }

    @PostMapping("/{id}/replay")
    @Transactional
    public ResponseEntity<OutboxMessage> replayMessage(@PathVariable UUID id) {
        OutboxMessage message = outboxRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Outbox message not found"));

        if (message.getStatus() != OutboxMessage.OutboxStatus.FAILED) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Only FAILED messages can be replayed");
        }

        message.setStatus(OutboxMessage.OutboxStatus.PENDING);
        message.setAttemptCount(0);
        message.setLastError(null);
        message.setNextAttemptAt(OffsetDateTime.now());
        message.setLockExpiry(null);
        message.setOwner(null);

        return ResponseEntity.ok(outboxRepository.save(message));
    }
}
