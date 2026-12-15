package com.platform.controlplane.repository;

import com.platform.controlplane.domain.PlatformEnvironment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface PlatformEnvironmentRepository extends JpaRepository<PlatformEnvironment, UUID> {
    Optional<PlatformEnvironment> findByName(String name);
}
