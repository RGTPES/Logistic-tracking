package com.logistic.tracking.ai.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import java.util.List;

@JsonIgnoreProperties(ignoreUnknown = true)
public record IncidentSummaryPayload(
        String scopeLabel,
        String overview,
        int totalIncidents,
        List<IncidentCauseGroup> topCauses,
        List<IncidentCriticalCase> criticalCases,
        List<String> recommendedActions
) {
}
