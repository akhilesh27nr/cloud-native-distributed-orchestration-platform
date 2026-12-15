package com.platform.controlplane.repository;

import com.platform.controlplane.domain.Cell;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

@Repository
public interface CellRepository extends JpaRepository<Cell, UUID> {
    Optional<Cell> findByCellId(String cellId);
}
