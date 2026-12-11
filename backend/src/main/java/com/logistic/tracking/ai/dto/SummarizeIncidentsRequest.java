package com.logistic.tracking.ai.dto;

import com.logistic.tracking.incident.IncidentSeverity;
import com.logistic.tracking.incident.IncidentStatus;
import com.logistic.tracking.incident.IncidentType;

import java.time.LocalDate;
import java.util.UUID;

public record SummarizeIncidentsRequest(
        UUID orderId,
        UUID shipperId,
        LocalDate fromDate,
        LocalDate toDate,
        IncidentStatus status,
        IncidentSeverity severity,
        IncidentType incidentType,
        String scopeLabel
) {
}
