package com.logistic.tracking.order;

import jakarta.persistence.EntityManager;
import jakarta.persistence.TypedQuery;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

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
class OrderRepositoryCustomImplTest {

    @Mock
    private EntityManager entityManager;

    @Mock
    private TypedQuery<Order> typedQuery;

    private OrderRepositoryCustomImpl repository;

    @BeforeEach
    void setUp() {
        repository = new OrderRepositoryCustomImpl();
        repository.entityManager = entityManager;
    }

    @Test
    void findFilteredOrders_withAllNullFilters_omitsNullChecksAndParameters() {
        when(entityManager.createQuery(anyString(), eq(Order.class))).thenReturn(typedQuery);
        when(typedQuery.getResultList()).thenReturn(List.of());

        List<Order> result = repository.findFilteredOrders(null, null, null);

        assertTrue(result.isEmpty());

        ArgumentCaptor<String> jpqlCaptor = ArgumentCaptor.forClass(String.class);
        verify(entityManager).createQuery(jpqlCaptor.capture(), eq(Order.class));
        String jpql = jpqlCaptor.getValue();
        assertFalse(jpql.toUpperCase().contains("IS NULL"));
        assertTrue(jpql.contains("WHERE 1 = 1 ORDER BY o.createdAt DESC"));

        verify(typedQuery).getResultList();
        verifyNoMoreInteractions(typedQuery);
    }

    @Test
    void findFilteredOrders_withAllFilters_emitsAndBindsAllThreePredicates() {
        UUID shipperId = UUID.randomUUID();
        Order order = new Order();
        when(entityManager.createQuery(anyString(), eq(Order.class))).thenReturn(typedQuery);
        when(typedQuery.getResultList()).thenReturn(List.of(order));

        List<Order> result = repository.findFilteredOrders(shipperId, OrderStatus.IN_TRANSIT, "%log%");

        assertEquals(List.of(order), result);

        ArgumentCaptor<String> jpqlCaptor = ArgumentCaptor.forClass(String.class);
        verify(entityManager).createQuery(jpqlCaptor.capture(), eq(Order.class));
        String jpql = jpqlCaptor.getValue();
        assertFalse(jpql.toUpperCase().contains("IS NULL"));
        assertTrue(jpql.contains("AND s.id = :shipperId"));
        assertTrue(jpql.contains("AND o.status = :status"));
        assertTrue(jpql.contains("LIKE :searchPattern"));
        assertTrue(jpql.endsWith(" ORDER BY o.createdAt DESC"));

        verify(typedQuery).setParameter("shipperId", shipperId);
        verify(typedQuery).setParameter("status", OrderStatus.IN_TRANSIT);
        verify(typedQuery).setParameter("searchPattern", "%log%");
        verify(typedQuery).getResultList();
        verifyNoMoreInteractions(typedQuery);
    }
}
