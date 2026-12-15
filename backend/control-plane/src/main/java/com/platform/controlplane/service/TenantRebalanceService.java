package com.platform.controlplane.service;

import com.platform.controlplane.domain.Cell;
import com.platform.controlplane.domain.Tenant;
import com.platform.controlplane.repository.CellRepository;
import com.platform.controlplane.repository.TenantRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;
import java.util.UUID;

@Service
public class TenantRebalanceService {

    private static final Logger log = LoggerFactory.getLogger(TenantRebalanceService.class);

    private final TenantRepository tenantRepository;
    private final CellRepository cellRepository;
    private final StringRedisTemplate redisTemplate;

    public TenantRebalanceService(TenantRepository tenantRepository, 
                                  CellRepository cellRepository, 
                                  StringRedisTemplate redisTemplate) {
        this.tenantRepository = tenantRepository;
        this.cellRepository = cellRepository;
        this.redisTemplate = redisTemplate;
    }

    @Transactional
    public RebalanceResult rebalanceTenant(UUID tenantId, String targetCellId) {
        Tenant tenant = tenantRepository.findById(tenantId)
                .orElseThrow(() -> new IllegalArgumentException("Tenant not found: " + tenantId));
                
        Cell targetCell = cellRepository.findByCellId(targetCellId)
                .orElseThrow(() -> new IllegalArgumentException("Target cell not found: " + targetCellId));

        if (!"ACTIVE".equals(targetCell.getStatus())) {
            throw new IllegalStateException("Target cell is not ACTIVE: " + targetCellId);
        }
        
        if (tenant.getAssignedCell() != null && tenant.getAssignedCell().equals(targetCell.getId().toString())) {
            return new RebalanceResult(tenant.getKey(), tenant.getAssignedCell(), targetCellId, "No change needed");
        }
        
        String previousCellId = tenant.getAssignedCell();
        
        // Update DB
        tenant.setAssignedCell(targetCell.getId().toString());
        tenantRepository.save(tenant);
        
        // Adjust tenant counts
        if (previousCellId != null) {
            cellRepository.findByCellId(previousCellId).ifPresent(prevCell -> {
                prevCell.setTenantCount(Math.max(0, prevCell.getTenantCount() - 1));
                cellRepository.save(prevCell);
            });
        }
        
        targetCell.setTenantCount(targetCell.getTenantCount() + 1);
        cellRepository.save(targetCell);
        
        // Update Redis Routing for Gateway (both UUID key for X-Tenant-ID header lookups and slug key)
        String idRoutingKey = "cell:routing:" + tenant.getId();
        String slugRoutingKey = "cell:routing:" + tenant.getKey();
        redisTemplate.opsForValue().set(idRoutingKey, targetCellId);
        redisTemplate.opsForValue().set(slugRoutingKey, targetCellId);
        
        log.info("Rebalanced tenant {} from {} to {}", tenant.getKey(), previousCellId, targetCellId);
        
        return new RebalanceResult(tenant.getKey(), previousCellId, targetCellId, "Success");
    }

    public record RebalanceResult(String tenantKey, String previousCell, String newCell, String note) {}
}
