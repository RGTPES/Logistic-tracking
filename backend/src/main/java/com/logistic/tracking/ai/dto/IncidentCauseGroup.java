package com.logistic.tracking.ai.dto;

public record IncidentCauseGroup(
        String category,
        int count,
        String summary
) {
}
