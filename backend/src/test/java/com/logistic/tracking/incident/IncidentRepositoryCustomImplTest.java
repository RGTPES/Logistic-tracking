package com.logistic.tracking.incident;

import jakarta.persistence.EntityManager;
import jakarta.persistence.TypedQuery;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoMoreInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class IncidentRepositoryCustomImplTest {

    @Mock
    private EntityManager entityManager;

    @Mock
    private TypedQuery<Incident> typedQuery;

    private IncidentRepositoryCustomImpl repository;

    @BeforeEach
    void setUp() {
        repository = new IncidentRepositoryCustomImpl();
        repository.entityManager = entityManager;
    }

    @Test
    void findForAiSummary_withOnlyFromInstant_omitsNullChecksAndBindsOnlyFromInstant() {
        Instant since = Instant.parse("2026-12-11T00:00:00Z");
        Incident incident = new Incident();
        when(entityManager.createQuery(anyString(), eq(Incident.class))).thenReturn(typedQuery);
        when(typedQuery.getResultList()).thenReturn(List.of(incident));

        List<Incident> result = repository.findForAiSummary(null, null, since, null, null, null, null);

        assertEquals(List.of(incident), result);

        ArgumentCaptor<String> jpqlCaptor = ArgumentCaptor.forClass(String.class);
        verify(entityManager).createQuery(jpqlCaptor.capture(), eq(Incident.class));
        String jpql = jpqlCaptor.getValue();
        assertFalse(jpql.toUpperCase().contains("IS NULL"));
        assertTrue(jpql.contains("AND i.createdAt >= :fromInstant"));
        assertFalse(jpql.contains(":orderId"));
        assertFalse(jpql.contains(":shipperId"));
        assertFalse(jpql.contains(":toInstant"));
        assertFalse(jpql.contains(":status"));
        assertFalse(jpql.contains(":severity"));
        assertFalse(jpql.contains(":incidentType"));

        verify(typedQuery).setParameter("fromInstant", since);
        verify(typedQuery).getResultList();
        verifyNoMoreInteractions(typedQuery);
    }

    @Test
    void findForAiSummary_withAllFilters_emitsAndBindsAllSevenPredicates() {
        UUID orderId = UUID.randomUUID();
        UUID shipperId = UUID.randomUUID();
        Instant fromInstant = Instant.parse("2026-12-10T00:00:00Z");
        Instant toInstant = Instant.parse("2026-12-11T00:00:00Z");
        when(entityManager.createQuery(anyString(), eq(Incident.class))).thenReturn(typedQuery);
        when(typedQuery.getResultList()).thenReturn(List.of());

        List<Incident> result = repository.findForAiSummary(
                orderId,
                shipperId,
                fromInstant,
                toInstant,
                IncidentStatus.OPEN,
                IncidentSeverity.HIGH,
                IncidentType.VEHICLE_ISSUE
        );

        assertTrue(result.isEmpty());

        ArgumentCaptor<String> jpqlCaptor = ArgumentCaptor.forClass(String.class);
        verify(entityManager).createQuery(jpqlCaptor.capture(), eq(Incident.class));
        String jpql = jpqlCaptor.getValue();
        assertFalse(jpql.toUpperCase().contains("IS NULL"));
        assertTrue(jpql.contains("AND o.id = :orderId"));
        assertTrue(jpql.contains("AND s.id = :shipperId"));
        assertTrue(jpql.contains("AND i.createdAt >= :fromInstant"));
        assertTrue(jpql.contains("AND i.createdAt < :toInstant"));
        assertTrue(jpql.contains("AND i.status = :status"));
        assertTrue(jpql.contains("AND i.severity = :severity"));
        assertTrue(jpql.contains("AND i.incidentType = :incidentType"));
        assertTrue(jpql.endsWith(" ORDER BY i.createdAt DESC"));

        verify(typedQuery).setParameter("orderId", orderId);
        verify(typedQuery).setParameter("shipperId", shipperId);
        verify(typedQuery).setParameter("fromInstant", fromInstant);
        verify(typedQuery).setParameter("toInstant", toInstant);
        verify(typedQuery).setParameter("status", IncidentStatus.OPEN);
        verify(typedQuery).setParameter("severity", IncidentSeverity.HIGH);
        verify(typedQuery).setParameter("incidentType", IncidentType.VEHICLE_ISSUE);
        verify(typedQuery).getResultList();
        verifyNoMoreInteractions(typedQuery);
    }

    @Test
    void findFilteredIncidents_withAllNullFilters_omitsAllPredicatesAndParameters() {
        when(entityManager.createQuery(anyString(), eq(Incident.class))).thenReturn(typedQuery);
        when(typedQuery.getResultList()).thenReturn(List.of());

        List<Incident> result = repository.findFilteredIncidents(null, null, null, null, null, null);

        assertTrue(result.isEmpty());

        ArgumentCaptor<String> jpqlCaptor = ArgumentCaptor.forClass(String.class);
        verify(entityManager).createQuery(jpqlCaptor.capture(), eq(Incident.class));
        String jpql = jpqlCaptor.getValue();
        assertFalse(jpql.toUpperCase().contains("IS NULL"));
        assertTrue(jpql.contains("WHERE 1 = 1 ORDER BY i.createdAt DESC"));

        verify(typedQuery).getResultList();
        verifyNoMoreInteractions(typedQuery);
    }

    @Test
    void findFilteredIncidents_withAllFilters_emitsAndBindsAllSixPredicates() {
        UUID shipperId = UUID.randomUUID();
        UUID orderId = UUID.randomUUID();
        when(entityManager.createQuery(anyString(), eq(Incident.class))).thenReturn(typedQuery);
        when(typedQuery.getResultList()).thenReturn(List.of());

        repository.findFilteredIncidents(
                shipperId,
                orderId,
                IncidentStatus.RESOLVED,
                IncidentSeverity.LOW,
                IncidentType.CUSTOMER_UNREACHABLE,
                "%log%"
        );

        ArgumentCaptor<String> jpqlCaptor = ArgumentCaptor.forClass(String.class);
        verify(entityManager).createQuery(jpqlCaptor.capture(), eq(Incident.class));
        String jpql = jpqlCaptor.getValue();
        assertFalse(jpql.toUpperCase().contains("IS NULL"));
        assertTrue(jpql.contains("AND s.id = :shipperId"));
        assertTrue(jpql.contains("AND o.id = :orderId"));
        assertTrue(jpql.contains("AND i.status = :status"));
        assertTrue(jpql.contains("AND i.severity = :severity"));
        assertTrue(jpql.contains("AND i.incidentType = :incidentType"));
        assertTrue(jpql.contains("LIKE :searchPattern"));

        verify(typedQuery).setParameter("shipperId", shipperId);
        verify(typedQuery).setParameter("orderId", orderId);
        verify(typedQuery).setParameter("status", IncidentStatus.RESOLVED);
        verify(typedQuery).setParameter("severity", IncidentSeverity.LOW);
        verify(typedQuery).setParameter("incidentType", IncidentType.CUSTOMER_UNREACHABLE);
        verify(typedQuery).setParameter("searchPattern", "%log%");
        verify(typedQuery).getResultList();
        verifyNoMoreInteractions(typedQuery);
    }
}
