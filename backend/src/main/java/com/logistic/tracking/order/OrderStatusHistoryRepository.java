package com.logistic.tracking.order;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface OrderStatusHistoryRepository extends JpaRepository<OrderStatusHistory, UUID> {

    @Query("""
            SELECT h FROM OrderStatusHistory h
            JOIN FETCH h.changedBy
            WHERE h.order.id = :orderId
            ORDER BY h.createdAt ASC
            """)
    List<OrderStatusHistory> findByOrderIdOrderByCreatedAtAsc(@Param("orderId") UUID orderId);

    @Query("""
            SELECT h FROM OrderStatusHistory h
            JOIN FETCH h.changedBy
            WHERE h.order.id IN :orderIds
            ORDER BY h.createdAt ASC
            """)
    List<OrderStatusHistory> findByOrderIdsOrderByCreatedAtAsc(@Param("orderIds") Collection<UUID> orderIds);

    @Query("""
            SELECT h FROM OrderStatusHistory h
            JOIN FETCH h.order
            JOIN FETCH h.changedBy
            ORDER BY h.createdAt DESC
            """)
    List<OrderStatusHistory> findRecentHistory(Pageable pageable);
}
