package com.platform.controlplane.domain;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "user_dashboard_preferences")
public class UserDashboardPreference {

    @Id
    private UUID id = UUID.randomUUID();

    @Column(name = "username", nullable = false, unique = true, length = 150)
    private String username;

    @Column(name = "theme", length = 50)
    private String theme = "dark";

    @Column(name = "widget_layout_json", columnDefinition = "TEXT")
    private String widgetLayoutJson; // JSON array of widget configs

    @Column(name = "favorite_pages_json", columnDefinition = "TEXT")
    private String favoritePagesJson; // JSON array of paths

    @Column(name = "custom_kpis_json", columnDefinition = "TEXT")
    private String customKpisJson; // JSON array of KPI configs

    @Column(name = "custom_filters_json", columnDefinition = "TEXT")
    private String customFiltersJson; // JSON object of filter settings

    @Column(name = "saved_dashboards_json", columnDefinition = "TEXT")
    private String savedDashboardsJson; // JSON array of saved dashboard configs

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt = OffsetDateTime.now();

    public UserDashboardPreference() {}

    public UserDashboardPreference(String username) {
        this.username = username;
    }

    // Getters & Setters
    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public String getUsername() { return username; }
    public void setUsername(String u) { this.username = u; }
    public String getTheme() { return theme; }
    public void setTheme(String t) { this.theme = t; this.updatedAt = OffsetDateTime.now(); }
    public String getWidgetLayoutJson() { return widgetLayoutJson; }
    public void setWidgetLayoutJson(String j) { this.widgetLayoutJson = j; this.updatedAt = OffsetDateTime.now(); }
    public String getFavoritePagesJson() { return favoritePagesJson; }
    public void setFavoritePagesJson(String j) { this.favoritePagesJson = j; this.updatedAt = OffsetDateTime.now(); }
    public String getCustomKpisJson() { return customKpisJson; }
    public void setCustomKpisJson(String j) { this.customKpisJson = j; this.updatedAt = OffsetDateTime.now(); }
    public String getCustomFiltersJson() { return customFiltersJson; }
    public void setCustomFiltersJson(String j) { this.customFiltersJson = j; this.updatedAt = OffsetDateTime.now(); }
    public String getSavedDashboardsJson() { return savedDashboardsJson; }
    public void setSavedDashboardsJson(String j) { this.savedDashboardsJson = j; this.updatedAt = OffsetDateTime.now(); }
    public OffsetDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(OffsetDateTime t) { this.updatedAt = t; }
}
