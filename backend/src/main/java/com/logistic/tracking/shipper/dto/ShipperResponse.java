package com.logistic.tracking.shipper.dto;

import com.logistic.tracking.shipper.Shipper;
import com.logistic.tracking.shipper.ShipperStatus;
import com.logistic.tracking.user.User;

import java.time.Instant;
import java.util.UUID;

public record ShipperResponse(
        UUID id,
        UUID userId,
        String fullName,
        String email,
        String phone,
        String vehicleType,
        String licensePlate,
        String currentArea,
        ShipperStatus status,
        boolean isActive,
        int activeOrderCount,
        Instant createdAt
) {
    public static ShipperResponse from(Shipper shipper, int activeOrderCount) {
        User user = shipper.getUser();
        return new ShipperResponse(
                shipper.getId(),
                user.getId(),
                user.getFullName(),
                user.getEmail(),
                user.getPhone(),
                shipper.getVehicleType(),
                shipper.getLicensePlate(),
                shipper.getCurrentArea(),
                shipper.getStatus(),
                user.isActive(),
                activeOrderCount,
                shipper.getCreatedAt()
        );
    }
}
