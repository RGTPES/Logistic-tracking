package com.logistic.tracking.dashboard.dto;

import com.logistic.tracking.incident.IncidentSeverity;
import com.logistic.tracking.incident.IncidentStatus;

public record DashboardOpenIncident(
        String id,
        String trackingCode,
        String shipperName,
        String incidentType,
        IncidentSeverity severity,
        IncidentStatus status,
        String createdAtText
) {
}
