package com.platform.controlplane.api;

import com.platform.controlplane.service.TenantRebalanceService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;
import java.util.Map;

@RestController
@RequestMapping("/internal/v1/admin/tenants")
public class CellRebalanceController {

    private final TenantRebalanceService rebalanceService;

    public CellRebalanceController(TenantRebalanceService rebalanceService) {
        this.rebalanceService = rebalanceService;
    }

    @PostMapping("/{tenantId}/rebalance")
    public ResponseEntity<TenantRebalanceService.RebalanceResult> rebalanceTenant(
            @PathVariable UUID tenantId,
            @RequestBody Map<String, String> request) {
        String targetCellId = request.get("targetCellId");
        if (targetCellId == null || targetCellId.isBlank()) {
            return ResponseEntity.badRequest().build();
        }
        
        TenantRebalanceService.RebalanceResult result = rebalanceService.rebalanceTenant(tenantId, targetCellId);
        return ResponseEntity.ok(result);
    }
}
