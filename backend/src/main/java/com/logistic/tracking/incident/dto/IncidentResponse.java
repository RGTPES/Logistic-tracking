package com.logistic.tracking.incident.dto;

import com.logistic.tracking.incident.Incident;
import com.logistic.tracking.incident.IncidentSeverity;
import com.logistic.tracking.incident.IncidentStatus;
import com.logistic.tracking.incident.IncidentType;
import com.logistic.tracking.order.Order;
import com.logistic.tracking.shipper.Shipper;
import com.logistic.tracking.user.User;
import com.logistic.tracking.user.UserRole;

import java.time.Instant;
import java.util.UUID;

public record IncidentResponse(
        UUID id,
        UUID orderId,
        String trackingCode,
        UUID shipperId,
        String shipperName,
        String reportedByName,
        UserRole reportedByRole,
        IncidentType incidentType,
        IncidentSeverity severity,
        String description,
        IncidentStatus status,
        String resolutionNote,
        Instant createdAt,
        Instant resolvedAt
) {
    public static IncidentResponse from(Incident incident) {
        Order order = incident.getOrder();
        Shipper shipper = order.getShipper();
        User shipperUser = shipper != null ? shipper.getUser() : null;
        User reporter = incident.getReportedBy();

        return new IncidentResponse(
                incident.getId(),
                order.getId(),
                order.getTrackingCode(),
                shipper != null ? shipper.getId() : null,
                shipperUser != null ? shipperUser.getFullName() : null,
                reporter != null ? reporter.getFullName() : "Hệ thống",
                reporter != null ? reporter.getRole() : null,
                incident.getIncidentType(),
                incident.getSeverity(),
                incident.getDescription(),
                incident.getStatus(),
                incident.getResolutionNote(),
                incident.getCreatedAt(),
                incident.getResolvedAt()
        );
    }
}
