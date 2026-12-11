package com.logistic.tracking.shipper;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ShipperRepository extends JpaRepository<Shipper, UUID> {

    Optional<Shipper> findByUserId(UUID userId);

    @Query("SELECT s FROM Shipper s JOIN FETCH s.user ORDER BY s.createdAt DESC")
    List<Shipper> findAllWithUserOrderByCreatedAtDesc();
}
