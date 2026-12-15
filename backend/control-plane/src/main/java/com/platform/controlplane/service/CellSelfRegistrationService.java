package com.platform.controlplane.service;

import com.platform.controlplane.domain.Cell;
import com.platform.controlplane.repository.CellRepository;
import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.Optional;

@Service
public class CellSelfRegistrationService {

    private static final Logger log = LoggerFactory.getLogger(CellSelfRegistrationService.class);

    private final CellRepository cellRepository;

    @Value("${platform.cell.id:cell-alpha}")
    private String cellId;

    @Value("${platform.cell.url:http://localhost:8081}")
    private String cellUrl;

    @Value("${platform.cell.region:local}")
    private String cellRegion;

    public CellSelfRegistrationService(CellRepository cellRepository) {
        this.cellRepository = cellRepository;
    }

    @PostConstruct
    @Transactional
    public void registerCell() {
        log.info("Registering cell in central metadata plane. ID: {}, URL: {}", cellId, cellUrl);
        Optional<Cell> existingCell = cellRepository.findByCellId(cellId);
        
        if (existingCell.isPresent()) {
            Cell cell = existingCell.get();
            cell.setCellUrl(cellUrl);
            cell.setRegion(cellRegion);
            cell.setLastHeartbeatAt(OffsetDateTime.now());
            cell.setStatus("ACTIVE");
            cellRepository.save(cell);
        } else {
            Cell newCell = new Cell();
            newCell.setCellId(cellId);
            newCell.setCellUrl(cellUrl);
            newCell.setRegion(cellRegion);
            newCell.setStatus("ACTIVE");
            cellRepository.save(newCell);
        }
    }

    @Scheduled(fixedRateString = "${platform.cell.heartbeat-rate-ms:30000}")
    @Transactional
    public void sendHeartbeat() {
        cellRepository.findByCellId(cellId).ifPresent(cell -> {
            cell.setLastHeartbeatAt(OffsetDateTime.now());
            cellRepository.save(cell);
        });
    }
}
