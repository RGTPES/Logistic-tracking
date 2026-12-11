package com.logistic.tracking.order.dto;

import com.logistic.tracking.order.OrderStatus;
import jakarta.validation.constraints.NotNull;

public record UpdateOrderStatusRequest(
        @NotNull(message = "Vui lòng chọn trạng thái mới")
        OrderStatus toStatus,
        String note,
        Boolean explicitReject
) {
    public UpdateOrderStatusRequest(OrderStatus toStatus, String note) {
        this(toStatus, note, false);
    }
}
