package com.logistic.tracking.incident;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface IncidentRepository extends JpaRepository<Incident, UUID>, IncidentRepositoryCustom {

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
            LEFT JOIN FETCH s.user
            JOIN FETCH i.reportedBy
            ORDER BY i.createdAt DESC
            """)
    List<Incident> findRecentIncidents(Pageable pageable);
}
