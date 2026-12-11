package com.logistic.tracking.order.dto;

import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public record AssignShipperRequest(
        @NotNull(message = "Vui lòng chọn shipper cần phân công")
        UUID shipperId,
        String note
) {
}
