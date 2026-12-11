package com.logistic.tracking.ai.dto;

import com.logistic.tracking.ai.AiIncidentSummary;
import com.logistic.tracking.ai.AiSummaryScopeType;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record IncidentSummaryResponse(
        UUID id,
        String scopeType,
        String scopeLabel,
        String overview,
        int totalIncidents,
        List<IncidentCauseGroup> topCauses,
        List<IncidentCriticalCase> criticalCases,
        List<String> recommendedActions,
        Instant createdAt
) {
    public static IncidentSummaryResponse from(AiIncidentSummary entity) {
        IncidentSummaryPayload payload = entity.getResultJson();
        String frontendScopeType = entity.getScopeType() == AiSummaryScopeType.ORDER ? "ORDER" : "FILTER";

        return new IncidentSummaryResponse(
                entity.getId(),
                frontendScopeType,
                payload != null ? payload.scopeLabel() : "Tổng hợp sự cố",
                payload != null ? payload.overview() : "",
                payload != null ? payload.totalIncidents() : 0,
                payload != null && payload.topCauses() != null ? payload.topCauses() : List.of(),
                payload != null && payload.criticalCases() != null ? payload.criticalCases() : List.of(),
                payload != null && payload.recommendedActions() != null ? payload.recommendedActions() : List.of(),
                entity.getCreatedAt()
        );
    }
}
