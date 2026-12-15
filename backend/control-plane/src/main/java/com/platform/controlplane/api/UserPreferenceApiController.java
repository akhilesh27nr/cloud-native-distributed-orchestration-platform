package com.platform.controlplane.api;

import com.platform.controlplane.domain.UserDashboardPreference;
import com.platform.controlplane.repository.UserDashboardPreferenceRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/preferences/dashboard")
@PreAuthorize("isAuthenticated()")
public class UserPreferenceApiController {

    private final UserDashboardPreferenceRepository prefRepository;

    public UserPreferenceApiController(UserDashboardPreferenceRepository prefRepository) {
        this.prefRepository = prefRepository;
    }

    @GetMapping
    public ResponseEntity<UserDashboardPreference> getMyPreferences() {
        String username = getCurrentUser();
        UserDashboardPreference pref = prefRepository.findByUsername(username)
            .orElseGet(() -> {
                UserDashboardPreference p = new UserDashboardPreference(username);
                return prefRepository.save(p);
            });
        return ResponseEntity.ok(pref);
    }

    @PatchMapping("/theme")
    public ResponseEntity<UserDashboardPreference> updateTheme(@RequestBody Map<String, String> body) {
        String username = getCurrentUser();
        UserDashboardPreference pref = getOrCreate(username);
        pref.setTheme(body.get("theme"));
        return ResponseEntity.ok(prefRepository.save(pref));
    }

    @PatchMapping("/layout")
    public ResponseEntity<UserDashboardPreference> updateLayout(@RequestBody Map<String, String> body) {
        String username = getCurrentUser();
        UserDashboardPreference pref = getOrCreate(username);
        pref.setWidgetLayoutJson(body.get("widgetLayoutJson"));
        return ResponseEntity.ok(prefRepository.save(pref));
    }

    @PatchMapping("/favorites")
    public ResponseEntity<UserDashboardPreference> updateFavorites(@RequestBody Map<String, String> body) {
        String username = getCurrentUser();
        UserDashboardPreference pref = getOrCreate(username);
        pref.setFavoritePagesJson(body.get("favoritePagesJson"));
        return ResponseEntity.ok(prefRepository.save(pref));
    }

    @PatchMapping("/kpis")
    public ResponseEntity<UserDashboardPreference> updateKpis(@RequestBody Map<String, String> body) {
        String username = getCurrentUser();
        UserDashboardPreference pref = getOrCreate(username);
        pref.setCustomKpisJson(body.get("customKpisJson"));
        return ResponseEntity.ok(prefRepository.save(pref));
    }

    @PatchMapping("/filters")
    public ResponseEntity<UserDashboardPreference> updateFilters(@RequestBody Map<String, String> body) {
        String username = getCurrentUser();
        UserDashboardPreference pref = getOrCreate(username);
        pref.setCustomFiltersJson(body.get("customFiltersJson"));
        return ResponseEntity.ok(prefRepository.save(pref));
    }

    @PatchMapping("/saved-dashboards")
    public ResponseEntity<UserDashboardPreference> updateSavedDashboards(@RequestBody Map<String, String> body) {
        String username = getCurrentUser();
        UserDashboardPreference pref = getOrCreate(username);
        pref.setSavedDashboardsJson(body.get("savedDashboardsJson"));
        return ResponseEntity.ok(prefRepository.save(pref));
    }

    @DeleteMapping
    public ResponseEntity<Void> resetPreferences() {
        String username = getCurrentUser();
        prefRepository.findByUsername(username).ifPresent(prefRepository::delete);
        return ResponseEntity.noContent().build();
    }

    private UserDashboardPreference getOrCreate(String username) {
        return prefRepository.findByUsername(username)
            .orElseGet(() -> prefRepository.save(new UserDashboardPreference(username)));
    }

    private String getCurrentUser() {
        try { return SecurityContextHolder.getContext().getAuthentication().getName(); }
        catch (Exception e) { return "anonymous"; }
    }
}
