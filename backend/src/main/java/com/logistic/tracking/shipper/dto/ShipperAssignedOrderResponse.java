package com.logistic.tracking.shipper.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record ShipperAssignedOrderResponse(
        UUID id,
        String trackingCode,
        String receiverName,
        String district,
        String status,
        BigDecimal codAmount,
        Instant updatedAt
) {
}
