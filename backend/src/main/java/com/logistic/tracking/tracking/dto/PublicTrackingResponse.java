package com.logistic.tracking.tracking.dto;

import com.logistic.tracking.order.OrderStatus;
import com.logistic.tracking.order.dto.OrderStatusHistoryResponse;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record PublicTrackingResponse(
        String trackingCode,
        OrderStatus status,
        String receiverName,
        String maskedPhone,
        String maskedArea,
        String itemDescription,
        BigDecimal codAmount,
        String shipperName,
        Instant updatedAt,
        List<OrderStatusHistoryResponse> history
) {
}
