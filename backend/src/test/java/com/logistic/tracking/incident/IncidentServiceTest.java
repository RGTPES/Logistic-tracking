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
import com.logistic.tracking.shipper.ShipperStatus;
import com.logistic.tracking.tracking.TrackingCacheService;
import com.logistic.tracking.user.User;
import com.logistic.tracking.user.UserRepository;
import com.logistic.tracking.user.UserRole;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class IncidentServiceTest {

    @Mock
    private IncidentRepository incidentRepository;
    @Mock
    private OrderRepository orderRepository;
    @Mock
    private OrderStatusHistoryRepository historyRepository;
    @Mock
    private ShipperRepository shipperRepository;
    @Mock
    private UserRepository userRepository;
    @Mock
    private TrackingCacheService trackingCacheService;

    private IncidentService incidentService;
    private User adminUser;
    private User shipperUser;
    private Shipper shipper;
    private AuthenticatedUser adminPrincipal;
    private AuthenticatedUser shipperPrincipal;

    @BeforeEach
    void setUp() {
        incidentService = new IncidentService(
                incidentRepository,
                orderRepository,
                historyRepository,
                shipperRepository,
                userRepository,
                new OrderStateMachine(),
                trackingCacheService
        );

        adminUser = new User();
        adminUser.setId(UUID.randomUUID());
        adminUser.setEmail("admin@logistic.vn");
        adminUser.setFullName("Admin Coordinator");
        adminUser.setRole(UserRole.ADMIN);
        adminUser.setActive(true);

        shipperUser = new User();
        shipperUser.setId(UUID.randomUUID());
        shipperUser.setEmail("shipper1@logistic.vn");
        shipperUser.setFullName("Trần Văn Giao");
        shipperUser.setRole(UserRole.SHIPPER);
        shipperUser.setActive(true);

        shipper = new Shipper();
        shipper.setId(UUID.randomUUID());
        shipper.setUser(shipperUser);
        shipper.setStatus(ShipperStatus.AVAILABLE);

        adminPrincipal = new AuthenticatedUser(
                adminUser.getId(), adminUser.getEmail(), adminUser.getFullName(),
                UserRole.ADMIN, "jti-admin", Instant.now().plusSeconds(3600)
        );
        shipperPrincipal = new AuthenticatedUser(
                shipperUser.getId(), shipperUser.getEmail(), shipperUser.getFullName(),
                UserRole.SHIPPER, "jti-shipper", Instant.now().plusSeconds(3600)
        );
    }

    @Test
    void createIncident_withMarkOrderFailedOnInTransitOrder_updatesOrderHistoryAndEvictsCache() {
        Order order = buildOrder(OrderStatus.IN_TRANSIT, shipper);
        when(orderRepository.findDetailById(order.getId())).thenReturn(Optional.of(order));
        when(shipperRepository.findByUserId(shipperUser.getId())).thenReturn(Optional.of(shipper));
        when(userRepository.findById(shipperUser.getId())).thenReturn(Optional.of(shipperUser));
        when(incidentRepository.save(any(Incident.class))).thenAnswer(inv -> {
            Incident inc = inv.getArgument(0);
            inc.setId(UUID.randomUUID());
            inc.setCreatedAt(Instant.now());
            return inc;
        });
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));
        when(historyRepository.save(any(OrderStatusHistory.class))).thenAnswer(inv -> inv.getArgument(0));

        CreateIncidentRequest request = new CreateIncidentRequest(
                IncidentType.CUSTOMER_UNREACHABLE,
                IncidentSeverity.HIGH,
                "Khách không nghe máy 3 lần",
                true
        );

        IncidentResponse response = incidentService.createIncident(order.getId(), request, shipperPrincipal);

        assertEquals(IncidentStatus.OPEN, response.status());
        assertEquals(IncidentSeverity.HIGH, response.severity());
        assertEquals(OrderStatus.FAILED, order.getStatus());
        assertEquals(1, order.getDeliveryAttempts());

        ArgumentCaptor<OrderStatusHistory> historyCaptor = ArgumentCaptor.forClass(OrderStatusHistory.class);
        verify(historyRepository).save(historyCaptor.capture());
        assertEquals(OrderStatus.IN_TRANSIT, historyCaptor.getValue().getFromStatus());
        assertEquals(OrderStatus.FAILED, historyCaptor.getValue().getToStatus());
        assertEquals("Báo cáo sự cố: Khách không nghe máy 3 lần", historyCaptor.getValue().getNote());
        verify(trackingCacheService).evict(order.getTrackingCode());
    }

    @Test
    void createIncident_withoutFailedTransition_doesNotMutateAssignedOrderOrEvictCache() {
        Order assignedOrder = buildOrder(OrderStatus.ASSIGNED, shipper);
        when(orderRepository.findDetailById(assignedOrder.getId())).thenReturn(Optional.of(assignedOrder));
        when(shipperRepository.findByUserId(shipperUser.getId())).thenReturn(Optional.of(shipper));
        when(userRepository.findById(shipperUser.getId())).thenReturn(Optional.of(shipperUser));
        when(incidentRepository.save(any(Incident.class))).thenAnswer(inv -> {
            Incident inc = inv.getArgument(0);
            inc.setId(UUID.randomUUID());
            return inc;
        });

        CreateIncidentRequest request = new CreateIncidentRequest(
                IncidentType.VEHICLE_ISSUE,
                null,
                "  Xe bị thủng lốp khi chuẩn bị đi lấy hàng  ",
                true
        );

        IncidentResponse response = incidentService.createIncident(assignedOrder.getId(), request, shipperPrincipal);

        assertEquals(IncidentSeverity.MEDIUM, response.severity());
        assertEquals("Xe bị thủng lốp khi chuẩn bị đi lấy hàng", response.description());
        assertEquals(OrderStatus.ASSIGNED, assignedOrder.getStatus());
        verify(orderRepository, never()).save(any());
        verify(historyRepository, never()).save(any());
        verify(trackingCacheService, never()).evict(any());
    }

    @Test
    void createAndListIncidents_blocksOtherShipperOrderAccess() {
        Shipper otherShipper = new Shipper();
        otherShipper.setId(UUID.randomUUID());
        Order otherOrder = buildOrder(OrderStatus.IN_TRANSIT, otherShipper);

        when(orderRepository.findDetailById(otherOrder.getId())).thenReturn(Optional.of(otherOrder));
        when(shipperRepository.findByUserId(shipperUser.getId())).thenReturn(Optional.of(shipper));

        AppException createEx = assertThrows(AppException.class, () -> incidentService.createIncident(
                otherOrder.getId(),
                new CreateIncidentRequest(IncidentType.OTHER, IncidentSeverity.LOW, "Test", false),
                shipperPrincipal
        ));
        assertEquals(HttpStatus.FORBIDDEN, createEx.getStatus());
        assertEquals("ORDER_ACCESS_DENIED", createEx.getErrorCode());

        AppException listEx = assertThrows(AppException.class, () -> incidentService.listIncidents(
                shipperPrincipal, otherOrder.getId(), null, null, null, null
        ));
        assertEquals(HttpStatus.FORBIDDEN, listEx.getStatus());
        assertEquals("ORDER_ACCESS_DENIED", listEx.getErrorCode());
    }

    @Test
    void updateIncident_setsResolvedAtOnResolvedAndClearsWhenReopened() {
        Order order = buildOrder(OrderStatus.FAILED, shipper);
        Incident incident = new Incident();
        incident.setId(UUID.randomUUID());
        incident.setOrder(order);
        incident.setReportedBy(shipperUser);
        incident.setIncidentType(IncidentType.WRONG_ADDRESS);
        incident.setSeverity(IncidentSeverity.HIGH);
        incident.setDescription("Sai số nhà");
        incident.setStatus(IncidentStatus.OPEN);
        incident.setCreatedAt(Instant.now());

        when(incidentRepository.findDetailById(incident.getId())).thenReturn(Optional.of(incident));
        when(incidentRepository.save(any(Incident.class))).thenAnswer(inv -> inv.getArgument(0));

        IncidentResponse resolved = incidentService.updateIncident(
                incident.getId(),
                new UpdateIncidentRequest(IncidentStatus.RESOLVED, "Đã liên hệ khách đổi địa chỉ")
        );
        assertEquals(IncidentStatus.RESOLVED, resolved.status());
        assertEquals("Đã liên hệ khách đổi địa chỉ", resolved.resolutionNote());
        assertNotNull(resolved.resolvedAt());

        IncidentResponse reopened = incidentService.updateIncident(
                incident.getId(),
                new UpdateIncidentRequest(IncidentStatus.IN_PROGRESS, null)
        );
        assertEquals(IncidentStatus.IN_PROGRESS, reopened.status());
        assertEquals("Đã liên hệ khách đổi địa chỉ", reopened.resolutionNote());
        assertNull(reopened.resolvedAt());
    }

    @Test
    void listIncidents_allowsAdminAcrossAllOrders() {
        Order order = buildOrder(OrderStatus.FAILED, shipper);
        Incident incident = new Incident();
        incident.setId(UUID.randomUUID());
        incident.setOrder(order);
        incident.setReportedBy(shipperUser);
        incident.setIncidentType(IncidentType.OTHER);
        incident.setSeverity(IncidentSeverity.LOW);
        incident.setDescription("Ghi chú");
        incident.setStatus(IncidentStatus.OPEN);

        when(incidentRepository.findFilteredIncidents(null, null, IncidentStatus.OPEN, null, null, "%log%"))
                .thenReturn(List.of(incident));

        List<IncidentResponse> result = incidentService.listIncidents(
                adminPrincipal, null, IncidentStatus.OPEN, null, null, " LOG "
        );

        assertEquals(1, result.size());
        assertEquals(order.getTrackingCode(), result.get(0).trackingCode());
    }

    private Order buildOrder(OrderStatus status, Shipper assignedShipper) {
        Order order = new Order();
        order.setId(UUID.randomUUID());
        order.setTrackingCode("LOG-20261209-INC1");
        order.setReceiverName("Khách A");
        order.setReceiverPhone("0909123456");
        order.setReceiverAddress("12 Nguyễn Trãi");
        order.setCodAmount(BigDecimal.ZERO);
        order.setStatus(status);
        order.setShipper(assignedShipper);
        order.setCreatedBy(adminUser);
        return order;
    }
}
