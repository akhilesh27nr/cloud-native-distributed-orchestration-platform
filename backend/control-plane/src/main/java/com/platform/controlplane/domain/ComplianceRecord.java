package com.platform.controlplane.domain;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "compliance_records")
public class ComplianceRecord {

    @Id
    private UUID id = UUID.randomUUID();

    @Column(name = "category", nullable = false, length = 100)
    private String category;

    @Column(name = "score", nullable = false)
    private double score;

    @Column(name = "violations_count", nullable = false)
    private int violationsCount;

    @Column(name = "details_json", columnDefinition = "TEXT")
    private String detailsJson;

    @Column(name = "checked_at", nullable = false)
    private OffsetDateTime checkedAt = OffsetDateTime.now();

    public ComplianceRecord() {}

    public ComplianceRecord(String category, double score, int violationsCount, String detailsJson) {
        this.category = category;
        this.score = score;
        this.violationsCount = violationsCount;
        this.detailsJson = detailsJson;
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }
    public double getScore() { return score; }
    public void setScore(double score) { this.score = score; }
    public int getViolationsCount() { return violationsCount; }
    public void setViolationsCount(int violationsCount) { this.violationsCount = violationsCount; }
    public String getDetailsJson() { return detailsJson; }
    public void setDetailsJson(String detailsJson) { this.detailsJson = detailsJson; }
    public OffsetDateTime getCheckedAt() { return checkedAt; }
    public void setCheckedAt(OffsetDateTime checkedAt) { this.checkedAt = checkedAt; }
}
