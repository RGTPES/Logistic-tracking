package com.logistic.tracking.incident;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface IncidentRepository extends JpaRepository<Incident, UUID> {

    @Query("""
            SELECT i FROM Incident i
            JOIN FETCH i.order o
            LEFT JOIN FETCH o.shipper s
            LEFT JOIN FETCH s.user
            JOIN FETCH i.reportedBy
            WHERE i.id = :id
            """)
    Optional<Incident> findDetailById(@Param("id") UUID id);

    @Query("""
            SELECT i FROM Incident i
            JOIN FETCH i.order o
            LEFT JOIN FETCH o.shipper s
            LEFT JOIN FETCH s.user su
            JOIN FETCH i.reportedBy rb
            WHERE (:shipperId IS NULL OR s.id = :shipperId)
              AND (:orderId IS NULL OR o.id = :orderId)
              AND (:status IS NULL OR i.status = :status)
              AND (:severity IS NULL OR i.severity = :severity)
              AND (:incidentType IS NULL OR i.incidentType = :incidentType)
              AND (:searchPattern IS NULL
                   OR LOWER(o.trackingCode) LIKE :searchPattern
                   OR LOWER(COALESCE(su.fullName, '')) LIKE :searchPattern
                   OR LOWER(i.description) LIKE :searchPattern)
            ORDER BY i.createdAt DESC
            """)
    List<Incident> findFilteredIncidents(
            @Param("shipperId") UUID shipperId,
            @Param("orderId") UUID orderId,
            @Param("status") IncidentStatus status,
            @Param("severity") IncidentSeverity severity,
            @Param("incidentType") IncidentType incidentType,
            @Param("searchPattern") String searchPattern
    );

    @Query("""
            SELECT i FROM Incident i
            JOIN FETCH i.order o
            LEFT JOIN FETCH o.shipper s
            LEFT JOIN FETCH s.user
            JOIN FETCH i.reportedBy
            WHERE (:orderId IS NULL OR o.id = :orderId)
              AND (:shipperId IS NULL OR s.id = :shipperId)
              AND (:fromInstant IS NULL OR i.createdAt >= :fromInstant)
              AND (:toInstant IS NULL OR i.createdAt < :toInstant)
              AND (:status IS NULL OR i.status = :status)
              AND (:severity IS NULL OR i.severity = :severity)
              AND (:incidentType IS NULL OR i.incidentType = :incidentType)
            ORDER BY i.createdAt DESC
            """)
    List<Incident> findForAiSummary(
            @Param("orderId") UUID orderId,
            @Param("shipperId") UUID shipperId,
            @Param("fromInstant") Instant fromInstant,
            @Param("toInstant") Instant toInstant,
            @Param("status") IncidentStatus status,
            @Param("severity") IncidentSeverity severity,
            @Param("incidentType") IncidentType incidentType
    );

    @Query("""
            SELECT i FROM Incident i
            JOIN FETCH i.order o
            LEFT JOIN FETCH o.shipper s
            LEFT JOIN FETCH s.user
            JOIN FETCH i.reportedBy
            ORDER BY i.createdAt DESC
            """)
    List<Incident> findRecentIncidents(Pageable pageable);
}
