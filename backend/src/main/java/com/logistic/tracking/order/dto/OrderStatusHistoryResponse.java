package com.logistic.tracking.order.dto;

import com.logistic.tracking.order.OrderStatus;
import com.logistic.tracking.order.OrderStatusHistory;
import com.logistic.tracking.user.User;
import com.logistic.tracking.user.UserRole;

import java.time.Instant;
import java.util.UUID;

public record OrderStatusHistoryResponse(
        UUID id,
        OrderStatus fromStatus,
        OrderStatus toStatus,
        String note,
        String changedByName,
        UserRole changedByRole,
        Instant createdAt
) {
    public static OrderStatusHistoryResponse from(OrderStatusHistory history) {
        User actor = history.getChangedBy();
        return new OrderStatusHistoryResponse(
                history.getId(),
                history.getFromStatus(),
                history.getToStatus(),
                history.getNote(),
                actor != null ? actor.getFullName() : "Hệ thống",
                actor != null ? actor.getRole() : null,
                history.getCreatedAt()
        );
    }
}
