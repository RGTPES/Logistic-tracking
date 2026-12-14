package com.logistic.tracking.incident;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.TypedQuery;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Repository
public class IncidentRepositoryCustomImpl implements IncidentRepositoryCustom {

    @PersistenceContext
    EntityManager entityManager;

    @Override
    public List<Incident> findFilteredIncidents(
            UUID shipperId,
            UUID orderId,
            IncidentStatus status,
            IncidentSeverity severity,
            IncidentType incidentType,
            String searchPattern
    ) {
        StringBuilder jpql = new StringBuilder("""
                SELECT i FROM Incident i
                JOIN FETCH i.order o
                LEFT JOIN FETCH o.shipper s
                LEFT JOIN FETCH s.user su
                JOIN FETCH i.reportedBy rb
                WHERE 1 = 1""");

        Map<String, Object> params = new LinkedHashMap<>();
        appendIfNonNull(jpql, params, " AND s.id = :shipperId", "shipperId", shipperId);
        appendIfNonNull(jpql, params, " AND o.id = :orderId", "orderId", orderId);
        appendIfNonNull(jpql, params, " AND i.status = :status", "status", status);
        appendIfNonNull(jpql, params, " AND i.severity = :severity", "severity", severity);
        appendIfNonNull(jpql, params, " AND i.incidentType = :incidentType", "incidentType", incidentType);
        appendIfNonNull(
                jpql,
                params,
                " AND (LOWER(o.trackingCode) LIKE :searchPattern OR LOWER(COALESCE(su.fullName, '')) LIKE :searchPattern OR LOWER(i.description) LIKE :searchPattern)",
                "searchPattern",
                searchPattern
        );
        jpql.append(" ORDER BY i.createdAt DESC");

        TypedQuery<Incident> query = entityManager.createQuery(jpql.toString(), Incident.class);
        params.forEach(query::setParameter);
        return query.getResultList();
    }

    @Override
    public List<Incident> findForAiSummary(
            UUID orderId,
            UUID shipperId,
            Instant fromInstant,
            Instant toInstant,
            IncidentStatus status,
            IncidentSeverity severity,
            IncidentType incidentType
    ) {
        StringBuilder jpql = new StringBuilder("""
                SELECT i FROM Incident i
                JOIN FETCH i.order o
                LEFT JOIN FETCH o.shipper s
                LEFT JOIN FETCH s.user
                JOIN FETCH i.reportedBy
                WHERE 1 = 1""");

        Map<String, Object> params = new LinkedHashMap<>();
        appendIfNonNull(jpql, params, " AND o.id = :orderId", "orderId", orderId);
        appendIfNonNull(jpql, params, " AND s.id = :shipperId", "shipperId", shipperId);
        appendIfNonNull(jpql, params, " AND i.createdAt >= :fromInstant", "fromInstant", fromInstant);
        appendIfNonNull(jpql, params, " AND i.createdAt < :toInstant", "toInstant", toInstant);
        appendIfNonNull(jpql, params, " AND i.status = :status", "status", status);
        appendIfNonNull(jpql, params, " AND i.severity = :severity", "severity", severity);
        appendIfNonNull(jpql, params, " AND i.incidentType = :incidentType", "incidentType", incidentType);
        jpql.append(" ORDER BY i.createdAt DESC");

        TypedQuery<Incident> query = entityManager.createQuery(jpql.toString(), Incident.class);
        params.forEach(query::setParameter);
        return query.getResultList();
    }

    private void appendIfNonNull(
            StringBuilder jpql,
            Map<String, Object> params,
            String clause,
            String paramName,
            Object value
    ) {
        if (value != null) {
            jpql.append(clause);
            params.put(paramName, value);
        }
    }
}
