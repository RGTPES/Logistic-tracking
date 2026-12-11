package com.logistic.tracking.order;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface OrderRepository extends JpaRepository<Order, UUID> {

    boolean existsByTrackingCode(String trackingCode);

    Optional<Order> findByTrackingCodeIgnoreCase(String trackingCode);

    @Query("""
            SELECT o FROM Order o
            LEFT JOIN FETCH o.shipper s
            LEFT JOIN FETCH s.user
            JOIN FETCH o.createdBy
            WHERE o.id = :id
            """)
    Optional<Order> findDetailById(@Param("id") UUID id);

    @Query("""
            SELECT o FROM Order o
            LEFT JOIN FETCH o.shipper s
            LEFT JOIN FETCH s.user
            JOIN FETCH o.createdBy
            WHERE UPPER(o.trackingCode) = UPPER(:trackingCode)
            """)
    Optional<Order> findDetailByTrackingCodeIgnoreCase(@Param("trackingCode") String trackingCode);

    @Query("""
            SELECT o FROM Order o
            LEFT JOIN FETCH o.shipper s
            LEFT JOIN FETCH s.user
            JOIN FETCH o.createdBy
            WHERE (:shipperId IS NULL OR s.id = :shipperId)
              AND (:status IS NULL OR o.status = :status)
              AND (:searchPattern IS NULL
                   OR LOWER(o.trackingCode) LIKE :searchPattern
                   OR LOWER(o.receiverName) LIKE :searchPattern
                   OR LOWER(o.receiverPhone) LIKE :searchPattern)
            ORDER BY o.createdAt DESC
            """)
    List<Order> findFilteredOrders(
            @Param("shipperId") UUID shipperId,
            @Param("status") OrderStatus status,
            @Param("searchPattern") String searchPattern
    );

    @Query("""
            SELECT o FROM Order o
            LEFT JOIN FETCH o.shipper s
            LEFT JOIN FETCH s.user
            JOIN FETCH o.createdBy
            WHERE o.createdAt >= :since
            ORDER BY o.createdAt DESC
            """)
    List<Order> findSince(@Param("since") Instant since);
}
