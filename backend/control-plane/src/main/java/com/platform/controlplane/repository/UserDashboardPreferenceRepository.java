package com.platform.controlplane.repository;

import com.platform.controlplane.domain.UserDashboardPreference;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface UserDashboardPreferenceRepository extends JpaRepository<UserDashboardPreference, UUID> {
    Optional<UserDashboardPreference> findByUsername(String username);
}
