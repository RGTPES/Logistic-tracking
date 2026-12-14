package com.logistic.tracking.order;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.TypedQuery;
import org.springframework.stereotype.Repository;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Repository
public class OrderRepositoryCustomImpl implements OrderRepositoryCustom {

    @PersistenceContext
    EntityManager entityManager;

    @Override
    public List<Order> findFilteredOrders(UUID shipperId, OrderStatus status, String searchPattern) {
        StringBuilder jpql = new StringBuilder("""
                SELECT o FROM Order o
                LEFT JOIN FETCH o.shipper s
                LEFT JOIN FETCH s.user
                JOIN FETCH o.createdBy
                WHERE 1 = 1""");

        Map<String, Object> params = new LinkedHashMap<>();
        appendIfNonNull(jpql, params, " AND s.id = :shipperId", "shipperId", shipperId);
        appendIfNonNull(jpql, params, " AND o.status = :status", "status", status);
        appendIfNonNull(
                jpql,
                params,
                " AND (LOWER(o.trackingCode) LIKE :searchPattern OR LOWER(o.receiverName) LIKE :searchPattern OR LOWER(o.receiverPhone) LIKE :searchPattern)",
                "searchPattern",
                searchPattern
        );
        jpql.append(" ORDER BY o.createdAt DESC");

        TypedQuery<Order> query = entityManager.createQuery(jpql.toString(), Order.class);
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
