package com.logistic.tracking.incident;

import com.logistic.tracking.auth.AuthenticatedUser;
import com.logistic.tracking.common.exception.AppException;
import com.logistic.tracking.incident.dto.CreateIncidentRequest;
import com.logistic.tracking.incident.dto.IncidentResponse;
import com.logistic.tracking.incident.dto.UpdateIncidentRequest;
import com.logistic.tracking.order.Order;
import com.logistic.tracking.order.OrderRepository;
import com.logistic.tracking.order.OrderStateMachine;
import com.logistic.tracking.order.OrderStatus;
import com.logistic.tracking.order.OrderStatusHistory;
import com.logistic.tracking.order.OrderStatusHistoryRepository;
import com.logistic.tracking.shipper.Shipper;
import com.logistic.tracking.shipper.ShipperRepository;
import com.logistic.tracking.tracking.TrackingCacheService;
import com.logistic.tracking.user.User;
import com.logistic.tracking.user.UserRepository;
import com.logistic.tracking.user.UserRole;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
public class IncidentService {

    private final IncidentRepository incidentRepository;
    private final OrderRepository orderRepository;
    private final OrderStatusHistoryRepository historyRepository;
    private final ShipperRepository shipperRepository;
    private final UserRepository userRepository;
    private final OrderStateMachine orderStateMachine;
    private final TrackingCacheService trackingCacheService;

    public IncidentService(
            IncidentRepository incidentRepository,
            OrderRepository orderRepository,
            OrderStatusHistoryRepository historyRepository,
            ShipperRepository shipperRepository,
            UserRepository userRepository,
            OrderStateMachine orderStateMachine,
            TrackingCacheService trackingCacheService
    ) {
        this.incidentRepository = incidentRepository;
        this.orderRepository = orderRepository;
        this.historyRepository = historyRepository;
        this.shipperRepository = shipperRepository;
        this.userRepository = userRepository;
        this.orderStateMachine = orderStateMachine;
        this.trackingCacheService = trackingCacheService;
    }

    @Transactional(readOnly = true)
    public List<IncidentResponse> listIncidents(
            AuthenticatedUser principal,
            UUID orderId,
            IncidentStatus status,
            IncidentSeverity severity,
            IncidentType incidentType,
            String search
    ) {
        UUID scopedShipperId = null;
        if (principal.role() == UserRole.SHIPPER) {
            Shipper shipper = resolveShipperProfile(principal.userId());
            if (orderId != null) {
                Order order = loadOrderOrThrow(orderId);
                assertOrderBelongsToShipper(order, shipper);
            }
            scopedShipperId = shipper.getId();
        }

        String searchPattern = StringUtils.hasText(search)
                ? "%" + search.trim().toLowerCase(Locale.ROOT) + "%"
                : null;

        return incidentRepository.findFilteredIncidents(
                        scopedShipperId,
                        orderId,
                        status,
                        severity,
                        incidentType,
                        searchPattern
                )
                .stream()
                .map(IncidentResponse::from)
                .toList();
    }

    @Transactional
    public IncidentResponse createIncident(
            UUID orderId,
            CreateIncidentRequest request,
            AuthenticatedUser principal
    ) {
        Order order = loadOrderOrThrow(orderId);
        if (principal.role() == UserRole.SHIPPER) {
            Shipper shipper = resolveShipperProfile(principal.userId());
            assertOrderBelongsToShipper(order, shipper);
        }

        User reporter = userRepository.findById(principal.userId())
                .orElseThrow(() -> new AppException(
                        HttpStatus.UNAUTHORIZED,
                        "USER_NOT_FOUND",
                        "Không tìm thấy tài khoản người báo cáo sự cố"
                ));

        Incident incident = new Incident();
        incident.setOrder(order);
        incident.setReportedBy(reporter);
        incident.setIncidentType(request.incidentType());
        incident.setSeverity(request.severity() != null ? request.severity() : IncidentSeverity.MEDIUM);
        incident.setDescription(request.description().trim());
        incident.setStatus(IncidentStatus.OPEN);

        Incident savedIncident = incidentRepository.save(incident);

        if (Boolean.TRUE.equals(request.markOrderFailed())
                && orderStateMachine.getAllowedTransitions(order.getStatus()).contains(OrderStatus.FAILED)) {
            OrderStatus previousStatus = order.getStatus();
            orderStateMachine.validateTransition(previousStatus, OrderStatus.FAILED, principal.role());

            order.setStatus(OrderStatus.FAILED);
            order.incrementDeliveryAttempts();
            orderRepository.save(order);
            historyRepository.save(new OrderStatusHistory(
                    order,
                    previousStatus,
                    OrderStatus.FAILED,
                    "Báo cáo sự cố: " + savedIncident.getDescription(),
                    reporter
            ));
            trackingCacheService.evict(order.getTrackingCode());
        }

        return IncidentResponse.from(savedIncident);
    }

    @Transactional
    public IncidentResponse updateIncident(UUID incidentId, UpdateIncidentRequest request) {
        Incident incident = incidentRepository.findDetailById(incidentId)
                .orElseThrow(() -> new AppException(
                        HttpStatus.NOT_FOUND,
                        "INCIDENT_NOT_FOUND",
                        "Không tìm thấy sự cố cần xử lý"
                ));

        incident.setStatus(request.status());
        if (StringUtils.hasText(request.resolutionNote())) {
            incident.setResolutionNote(request.resolutionNote().trim());
        }

        if (request.status() == IncidentStatus.RESOLVED) {
            if (incident.getResolvedAt() == null) {
                incident.setResolvedAt(Instant.now());
            }
        } else {
            incident.setResolvedAt(null);
        }

        Incident saved = incidentRepository.save(incident);
        return IncidentResponse.from(saved);
    }

    private Order loadOrderOrThrow(UUID orderId) {
        return orderRepository.findDetailById(orderId)
                .orElseThrow(() -> new AppException(
                        HttpStatus.NOT_FOUND,
                        "ORDER_NOT_FOUND",
                        "Không tìm thấy vận đơn"
                ));
    }

    private Shipper resolveShipperProfile(UUID userId) {
        return shipperRepository.findByUserId(userId)
                .orElseThrow(() -> new AppException(
                        HttpStatus.FORBIDDEN,
                        "SHIPPER_PROFILE_NOT_FOUND",
                        "Không tìm thấy hồ sơ shipper tương ứng với tài khoản"
                ));
    }

    private void assertOrderBelongsToShipper(Order order, Shipper shipper) {
        if (order.getShipper() == null || !order.getShipper().getId().equals(shipper.getId())) {
            throw new AppException(
                    HttpStatus.FORBIDDEN,
                    "ORDER_ACCESS_DENIED",
                    "Bạn không có quyền xem hoặc báo cáo sự cố cho vận đơn không thuộc về mình"
            );
        }
    }
}
