package com.logistic.tracking.order.dto;

import com.logistic.tracking.order.Order;
import com.logistic.tracking.order.OrderStatus;
import com.logistic.tracking.shipper.Shipper;
import com.logistic.tracking.user.User;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record OrderResponse(
        UUID id,
        String trackingCode,
        String receiverName,
        String receiverPhone,
        String receiverAddress,
        String ward,
        String district,
        String city,
        String itemDescription,
        BigDecimal codAmount,
        String deliveryNote,
        String rawMessage,
        OrderStatus status,
        int deliveryAttempts,
        UUID shipperId,
        String shipperName,
        String shipperPhone,
        String createdByName,
        Instant createdAt,
        Instant updatedAt,
        List<OrderStatusHistoryResponse> history
) {
    public static OrderResponse from(Order order, List<OrderStatusHistoryResponse> history) {
        Shipper shipper = order.getShipper();
        User shipperUser = shipper != null ? shipper.getUser() : null;
        User creator = order.getCreatedBy();
        return new OrderResponse(
                order.getId(),
                order.getTrackingCode(),
                order.getReceiverName(),
                order.getReceiverPhone(),
                order.getReceiverAddress(),
                order.getWard(),
                order.getDistrict(),
                order.getCity(),
                order.getItemDescription(),
                order.getCodAmount(),
                order.getDeliveryNote(),
                order.getRawMessage(),
                order.getStatus(),
                order.getDeliveryAttempts(),
                shipper != null ? shipper.getId() : null,
                shipperUser != null ? shipperUser.getFullName() : null,
                shipperUser != null ? shipperUser.getPhone() : null,
                creator != null ? creator.getFullName() : "Hệ thống",
                order.getCreatedAt(),
                order.getUpdatedAt(),
                history != null ? history : List.of()
        );
    }
}
