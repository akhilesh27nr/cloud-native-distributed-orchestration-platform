package com.platform.controlplane.dto;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;

public class RcaResultDTO {

    private String rootCause;
    private Double confidence;
    private List<String> contributingFactors = new ArrayList<>();
    private Timeline timeline;

    public String getRootCause() { return rootCause; }
    public void setRootCause(String rootCause) { this.rootCause = rootCause; }

    public Double getConfidence() { return confidence; }
    public void setConfidence(Double confidence) { this.confidence = confidence; }

    public List<String> getContributingFactors() { return contributingFactors; }
    public void setContributingFactors(List<String> contributingFactors) { this.contributingFactors = contributingFactors; }

    public Timeline getTimeline() { return timeline; }
    public void setTimeline(Timeline timeline) { this.timeline = timeline; }

    public static class Timeline {
        private List<Event> events = new ArrayList<>();

        public List<Event> getEvents() { return events; }
        public void setEvents(List<Event> events) { this.events = events; }

        public void addEvent(OffsetDateTime timestamp, String description) {
            this.events.add(new Event(timestamp, description));
        }

        public static class Event {
            private OffsetDateTime timestamp;
            private String description;

            public Event(OffsetDateTime timestamp, String description) {
                this.timestamp = timestamp;
                this.description = description;
            }

            public OffsetDateTime getTimestamp() { return timestamp; }
            public void setTimestamp(OffsetDateTime timestamp) { this.timestamp = timestamp; }

            public String getDescription() { return description; }
            public void setDescription(String description) { this.description = description; }
        }
    }
}
