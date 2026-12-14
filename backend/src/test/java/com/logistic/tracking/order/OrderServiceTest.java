package com.logistic.tracking.order;

import com.logistic.tracking.auth.AuthenticatedUser;
import com.logistic.tracking.common.exception.AppException;
import com.logistic.tracking.order.dto.AssignShipperRequest;
import com.logistic.tracking.order.dto.CreateOrderRequest;
import com.logistic.tracking.order.dto.OrderResponse;
import com.logistic.tracking.order.dto.UpdateOrderStatusRequest;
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
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class OrderServiceTest {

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

    private OrderService orderService;
    private User adminUser;
    private User shipperUser;
    private Shipper shipper;
    private AuthenticatedUser adminPrincipal;
    private AuthenticatedUser shipperPrincipal;

    @BeforeEach
    void setUp() {
        orderService = new OrderService(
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
        adminUser.setPhone("0901000001");
        adminUser.setRole(UserRole.ADMIN);
        adminUser.setActive(true);

        shipperUser = new User();
        shipperUser.setId(UUID.randomUUID());
        shipperUser.setEmail("shipper1@logistic.vn");
        shipperUser.setFullName("Nguyễn Văn Tài");
        shipperUser.setPhone("0909123456");
        shipperUser.setRole(UserRole.SHIPPER);
        shipperUser.setActive(true);

        shipper = new Shipper();
        shipper.setId(UUID.randomUUID());
        shipper.setUser(shipperUser);
        shipper.setVehicleType("Xe máy");
        shipper.setLicensePlate("59X1-12345");
        shipper.setCurrentArea("Quận 1");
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
    void createOrder_persistsPendingOrderAndInitialHistory() {
        when(userRepository.findById(adminUser.getId())).thenReturn(Optional.of(adminUser));
        when(orderRepository.existsByTrackingCode(any())).thenReturn(false);
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> {
            Order o = inv.getArgument(0);
            if (o.getId() == null) {
                o.setId(UUID.randomUUID());
            }
            return o;
        });
        when(historyRepository.save(any(OrderStatusHistory.class))).thenAnswer(inv -> inv.getArgument(0));

        CreateOrderRequest request = new CreateOrderRequest(
                "  Trần Thị B  ",
                " 0912345678 ",
                " 123 Lê Lợi ",
                "Bến Thành",
                "Quận 1",
                "TP.HCM",
                "Áo khoác",
                null,
                "   ",
                null
        );

        OrderResponse response = orderService.createOrder(request, adminPrincipal);

        assertNotNull(response.id());
        assertTrue(response.trackingCode().matches("^LOG-\\d{8}-[A-Z2-9]{4}$"));
        assertEquals("Trần Thị B", response.receiverName());
        assertEquals("0912345678", response.receiverPhone());
        assertEquals("123 Lê Lợi", response.receiverAddress());
        assertEquals(BigDecimal.ZERO, response.codAmount());
        assertNull(response.deliveryNote());
        assertEquals(OrderStatus.PENDING, response.status());
        assertEquals(1, response.history().size());
        assertNull(response.history().get(0).fromStatus());
        assertEquals(OrderStatus.PENDING, response.history().get(0).toStatus());
    }

    @Test
    void assignShipper_assignsPendingOrderRecordsHistoryAndEvictsCache() {
        Order order = buildOrder(OrderStatus.PENDING, null);
        when(orderRepository.findDetailById(order.getId())).thenReturn(Optional.of(order));
        when(shipperRepository.findById(shipper.getId())).thenReturn(Optional.of(shipper));
        when(userRepository.findById(adminUser.getId())).thenReturn(Optional.of(adminUser));
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));
        when(historyRepository.save(any(OrderStatusHistory.class))).thenAnswer(inv -> inv.getArgument(0));
        when(historyRepository.findByOrderIdOrderByCreatedAtAsc(order.getId())).thenReturn(List.of(
                new OrderStatusHistory(order, OrderStatus.PENDING, OrderStatus.ASSIGNED, "Giao gấp buổi sáng", adminUser)
        ));

        OrderResponse response = orderService.assignShipper(
                order.getId(),
                new AssignShipperRequest(shipper.getId(), "Giao gấp buổi sáng"),
                adminPrincipal
        );

        assertEquals(OrderStatus.ASSIGNED, response.status());
        assertEquals(shipper.getId(), response.shipperId());
        assertEquals("Nguyễn Văn Tài", response.shipperName());
        verify(trackingCacheService).evict(order.getTrackingCode());

        ArgumentCaptor<OrderStatusHistory> captor = ArgumentCaptor.forClass(OrderStatusHistory.class);
        verify(historyRepository).save(captor.capture());
        assertEquals(OrderStatus.PENDING, captor.getValue().getFromStatus());
        assertEquals(OrderStatus.ASSIGNED, captor.getValue().getToStatus());
    }

    @Test
    void assignShipper_rejectsNonPendingAndNonFailedOrder() {
        Order order = buildOrder(OrderStatus.PICKED_UP, shipper);
        when(orderRepository.findDetailById(order.getId())).thenReturn(Optional.of(order));

        AppException ex = assertThrows(AppException.class, () ->
                orderService.assignShipper(order.getId(), new AssignShipperRequest(shipper.getId(), null), adminPrincipal));

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatus());
        assertEquals("INVALID_STATUS_FOR_ASSIGNMENT", ex.getErrorCode());
        verify(orderRepository, never()).save(any());
        verify(trackingCacheService, never()).evict(any());
    }

    @Test
    void assignShipper_rejectsInactiveShipperAccount() {
        Order order = buildOrder(OrderStatus.PENDING, null);
        shipperUser.setActive(false);

        when(orderRepository.findDetailById(order.getId())).thenReturn(Optional.of(order));
        when(shipperRepository.findById(shipper.getId())).thenReturn(Optional.of(shipper));

        AppException ex = assertThrows(AppException.class, () ->
                orderService.assignShipper(order.getId(), new AssignShipperRequest(shipper.getId(), null), adminPrincipal));

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatus());
        assertEquals("SHIPPER_INACTIVE", ex.getErrorCode());
        verify(orderRepository, never()).save(any());
    }

    @Test
    void transitionStatus_allowsAssignedShipperAndEvictsCache() {
        Order order = buildOrder(OrderStatus.ASSIGNED, shipper);
        when(orderRepository.findDetailById(order.getId())).thenReturn(Optional.of(order));
        when(shipperRepository.findByUserId(shipperUser.getId())).thenReturn(Optional.of(shipper));
        when(userRepository.findById(shipperUser.getId())).thenReturn(Optional.of(shipperUser));
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));
        when(historyRepository.save(any(OrderStatusHistory.class))).thenAnswer(inv -> inv.getArgument(0));
        when(historyRepository.findByOrderIdOrderByCreatedAtAsc(order.getId())).thenReturn(List.of(
                new OrderStatusHistory(order, OrderStatus.ASSIGNED, OrderStatus.PICKED_UP, "Đã nhận hàng", shipperUser)
        ));

        OrderResponse response = orderService.transitionStatus(
                order.getId(),
                new UpdateOrderStatusRequest(OrderStatus.PICKED_UP, "Đã nhận hàng"),
                shipperPrincipal
        );

        assertEquals(OrderStatus.PICKED_UP, response.status());
        verify(trackingCacheService).evict(order.getTrackingCode());
    }

    @Test
    void transitionStatus_blocksOtherShipperIdorAttempt() {
        Shipper otherShipper = new Shipper();
        otherShipper.setId(UUID.randomUUID());
        Order order = buildOrder(OrderStatus.ASSIGNED, otherShipper);

        when(orderRepository.findDetailById(order.getId())).thenReturn(Optional.of(order));
        when(shipperRepository.findByUserId(shipperUser.getId())).thenReturn(Optional.of(shipper));

        AppException ex = assertThrows(AppException.class, () ->
                orderService.transitionStatus(
                        order.getId(),
                        new UpdateOrderStatusRequest(OrderStatus.PICKED_UP, null),
                        shipperPrincipal
                ));

        assertEquals(HttpStatus.FORBIDDEN, ex.getStatus());
        assertEquals("ORDER_ACCESS_DENIED", ex.getErrorCode());
        verify(orderRepository, never()).save(any());
        verify(trackingCacheService, never()).evict(any());
    }

    @Test
    void listOrders_scopesShipperAndBatchesHistoryFetch() {
        Order order = buildOrder(OrderStatus.ASSIGNED, shipper);
        when(shipperRepository.findByUserId(shipperUser.getId())).thenReturn(Optional.of(shipper));
        when(orderRepository.findFilteredOrders(shipper.getId(), OrderStatus.ASSIGNED, "%log%"))
                .thenReturn(List.of(order));
        when(historyRepository.findByOrderIdsOrderByCreatedAtAsc(List.of(order.getId())))
                .thenReturn(List.of(
                        new OrderStatusHistory(order, OrderStatus.PENDING, OrderStatus.ASSIGNED, "Assigned", adminUser)
                ));

        List<OrderResponse> results = orderService.listOrders(shipperPrincipal, OrderStatus.ASSIGNED, "  LOG  ");

        assertEquals(1, results.size());
        assertEquals(order.getTrackingCode(), results.get(0).trackingCode());
        assertEquals(1, results.get(0).history().size());
        verify(historyRepository, never()).findByOrderIdOrderByCreatedAtAsc(any());
    }

    @Test
    void getOrderById_blocksShipperFromReadingUnassignedOrder() {
        Order order = buildOrder(OrderStatus.PENDING, null);
        when(orderRepository.findDetailById(order.getId())).thenReturn(Optional.of(order));
        when(shipperRepository.findByUserId(shipperUser.getId())).thenReturn(Optional.of(shipper));

        AppException ex = assertThrows(AppException.class, () ->
                orderService.getOrderById(order.getId(), shipperPrincipal));

        assertEquals(HttpStatus.FORBIDDEN, ex.getStatus());
        assertEquals("ORDER_ACCESS_DENIED", ex.getErrorCode());
    }

    @Test
    void transitionStatus_incrementsDeliveryAttemptsWhenFailed() {
        Order order = buildOrder(OrderStatus.IN_TRANSIT, shipper);
        when(orderRepository.findDetailById(order.getId())).thenReturn(Optional.of(order));
        when(shipperRepository.findByUserId(shipperUser.getId())).thenReturn(Optional.of(shipper));
        when(userRepository.findById(shipperUser.getId())).thenReturn(Optional.of(shipperUser));
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));
        when(historyRepository.save(any(OrderStatusHistory.class))).thenAnswer(inv -> inv.getArgument(0));
        when(historyRepository.findByOrderIdOrderByCreatedAtAsc(order.getId())).thenReturn(List.of());

        OrderResponse response = orderService.transitionStatus(
                order.getId(),
                new UpdateOrderStatusRequest(OrderStatus.FAILED, "Khách không nghe máy"),
                shipperPrincipal
        );

        assertEquals(OrderStatus.FAILED, response.status());
        assertEquals(1, response.deliveryAttempts());
    }

    @Test
    void transitionStatus_blocksReturnUnderThreeAttemptsUnlessExplicitReject() {
        Order order = buildOrder(OrderStatus.FAILED, shipper);
        order.setDeliveryAttempts(1);
        when(orderRepository.findDetailById(order.getId())).thenReturn(Optional.of(order));

        AppException blocked = assertThrows(AppException.class, () ->
                orderService.transitionStatus(
                        order.getId(),
                        new UpdateOrderStatusRequest(OrderStatus.RETURNED, null, false),
                        adminPrincipal
                ));
        assertEquals(HttpStatus.BAD_REQUEST, blocked.getStatus());
        assertEquals("RETURN_BLOCKED_THREE_STRIKE", blocked.getErrorCode());
        verify(orderRepository, never()).save(any());

        when(userRepository.findById(adminUser.getId())).thenReturn(Optional.of(adminUser));
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));
        when(historyRepository.save(any(OrderStatusHistory.class))).thenAnswer(inv -> inv.getArgument(0));
        when(historyRepository.findByOrderIdOrderByCreatedAtAsc(order.getId())).thenReturn(List.of());

        OrderResponse earlyReturned = orderService.transitionStatus(
                order.getId(),
                new UpdateOrderStatusRequest(OrderStatus.RETURNED, null, true),
                adminPrincipal
        );
        assertEquals(OrderStatus.RETURNED, earlyReturned.status());
        verify(trackingCacheService).evict(order.getTrackingCode());
    }

    @Test
    void transitionStatus_allowsReturnWhenThreeAttemptsReached() {
        Order order = buildOrder(OrderStatus.FAILED, shipper);
        order.setDeliveryAttempts(3);
        when(orderRepository.findDetailById(order.getId())).thenReturn(Optional.of(order));
        when(userRepository.findById(adminUser.getId())).thenReturn(Optional.of(adminUser));
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));
        when(historyRepository.save(any(OrderStatusHistory.class))).thenAnswer(inv -> inv.getArgument(0));
        when(historyRepository.findByOrderIdOrderByCreatedAtAsc(order.getId())).thenReturn(List.of());

        OrderResponse returned = orderService.transitionStatus(
                order.getId(),
                new UpdateOrderStatusRequest(OrderStatus.RETURNED, "Đủ 3 lần thất bại, hoàn shop", false),
                adminPrincipal
        );
        assertEquals(OrderStatus.RETURNED, returned.status());
        assertEquals(3, returned.deliveryAttempts());
    }

    @Test
    void assignShipper_allowsReassigningAssignedOrderToDifferentShipperAndEvictsCache() {
        User newShipperUser = new User();
        newShipperUser.setId(UUID.randomUUID());
        newShipperUser.setFullName("Lê Minh Nhanh");
        newShipperUser.setPhone("0902000002");
        newShipperUser.setRole(UserRole.SHIPPER);
        newShipperUser.setActive(true);

        Shipper newShipper = new Shipper();
        newShipper.setId(UUID.randomUUID());
        newShipper.setUser(newShipperUser);
        newShipper.setStatus(ShipperStatus.AVAILABLE);

        Order order = buildOrder(OrderStatus.ASSIGNED, shipper);
        when(orderRepository.findDetailById(order.getId())).thenReturn(Optional.of(order));
        when(shipperRepository.findById(newShipper.getId())).thenReturn(Optional.of(newShipper));
        when(userRepository.findById(adminUser.getId())).thenReturn(Optional.of(adminUser));
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));
        when(historyRepository.save(any(OrderStatusHistory.class))).thenAnswer(inv -> inv.getArgument(0));
        when(historyRepository.findByOrderIdOrderByCreatedAtAsc(order.getId())).thenReturn(List.of());

        OrderResponse reassigned = orderService.assignShipper(
                order.getId(),
                new AssignShipperRequest(newShipper.getId(), null),
                adminPrincipal
        );

        assertEquals(OrderStatus.ASSIGNED, reassigned.status());
        assertEquals(newShipper.getId(), reassigned.shipperId());
        assertEquals("Lê Minh Nhanh", reassigned.shipperName());

        ArgumentCaptor<OrderStatusHistory> historyCaptor = ArgumentCaptor.forClass(OrderStatusHistory.class);
        verify(historyRepository).save(historyCaptor.capture());
        assertEquals(OrderStatus.ASSIGNED, historyCaptor.getValue().getFromStatus());
        assertEquals(OrderStatus.ASSIGNED, historyCaptor.getValue().getToStatus());
        assertTrue(historyCaptor.getValue().getNote().contains("Đổi tài xế từ Nguyễn Văn Tài sang Lê Minh Nhanh"));
        verify(trackingCacheService).evict(order.getTrackingCode());
    }

    @Test
    void assignShipper_rejectsReassigningToSameShipper() {
        Order order = buildOrder(OrderStatus.ASSIGNED, shipper);
        when(orderRepository.findDetailById(order.getId())).thenReturn(Optional.of(order));
        when(shipperRepository.findById(shipper.getId())).thenReturn(Optional.of(shipper));

        AppException ex = assertThrows(AppException.class, () ->
                orderService.assignShipper(
                        order.getId(),
                        new AssignShipperRequest(shipper.getId(), null),
                        adminPrincipal
                ));

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatus());
        assertEquals("SAME_SHIPPER_ASSIGNED", ex.getErrorCode());
        verify(orderRepository, never()).save(any());
    }

    private Order buildOrder(OrderStatus status, Shipper assignedShipper) {
        Order order = new Order();
        order.setId(UUID.randomUUID());
        order.setTrackingCode("LOG-20261209-AB12");
        order.setReceiverName("Khách hàng A");
        order.setReceiverPhone("0908888888");
        order.setReceiverAddress("100 Nguyễn Huệ");
        order.setCodAmount(BigDecimal.valueOf(250000));
        order.setStatus(status);
        order.setShipper(assignedShipper);
        order.setCreatedBy(adminUser);
        order.setCreatedAt(Instant.now());
        order.setUpdatedAt(Instant.now());
        return order;
    }
}
