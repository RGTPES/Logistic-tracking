package com.logistic.tracking.incident;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public interface IncidentRepositoryCustom {

    List<Incident> findFilteredIncidents(
            UUID shipperId,
            UUID orderId,
            IncidentStatus status,
            IncidentSeverity severity,
            IncidentType incidentType,
            String searchPattern
    );

    List<Incident> findForAiSummary(
            UUID orderId,
            UUID shipperId,
            Instant fromInstant,
            Instant toInstant,
            IncidentStatus status,
            IncidentSeverity severity,
            IncidentType incidentType
    );
}
