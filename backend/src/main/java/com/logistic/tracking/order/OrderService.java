package com.logistic.tracking.order;

import com.logistic.tracking.auth.AuthenticatedUser;
import com.logistic.tracking.common.exception.AppException;
import com.logistic.tracking.order.dto.AssignShipperRequest;
import com.logistic.tracking.order.dto.CreateOrderRequest;
import com.logistic.tracking.order.dto.OrderResponse;
import com.logistic.tracking.order.dto.OrderStatusHistoryResponse;
import com.logistic.tracking.order.dto.UpdateOrderStatusRequest;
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

import java.math.BigDecimal;
import java.security.SecureRandom;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class OrderService {

    private static final String TRACKING_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final DateTimeFormatter TRACKING_DATE_FORMAT = DateTimeFormatter.BASIC_ISO_DATE;
    private static final ZoneId VIETNAM_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final int MAX_TRACKING_GENERATION_ATTEMPTS = 10;

    private final OrderRepository orderRepository;
    private final OrderStatusHistoryRepository historyRepository;
    private final ShipperRepository shipperRepository;
    private final UserRepository userRepository;
    private final OrderStateMachine stateMachine;
    private final TrackingCacheService trackingCacheService;
    private final SecureRandom secureRandom = new SecureRandom();

    public OrderService(
            OrderRepository orderRepository,
            OrderStatusHistoryRepository historyRepository,
            ShipperRepository shipperRepository,
            UserRepository userRepository,
            OrderStateMachine stateMachine,
            TrackingCacheService trackingCacheService
    ) {
        this.orderRepository = orderRepository;
        this.historyRepository = historyRepository;
        this.shipperRepository = shipperRepository;
        this.userRepository = userRepository;
        this.stateMachine = stateMachine;
        this.trackingCacheService = trackingCacheService;
    }

    @Transactional(readOnly = true)
    public List<OrderResponse> listOrders(AuthenticatedUser principal, OrderStatus status, String search) {
        UUID scopedShipperId = resolveScopedShipperId(principal);
        String searchPattern = StringUtils.hasText(search)
                ? "%" + search.trim().toLowerCase(Locale.ROOT) + "%"
                : null;

        List<Order> orders = orderRepository.findFilteredOrders(scopedShipperId, status, searchPattern);
        if (orders.isEmpty()) {
            return List.of();
        }

        List<UUID> orderIds = orders.stream().map(Order::getId).toList();
        Map<UUID, List<OrderStatusHistoryResponse>> historyByOrderId = historyRepository
                .findByOrderIdsOrderByCreatedAtAsc(orderIds)
                .stream()
                .collect(Collectors.groupingBy(
                        item -> item.getOrder().getId(),
                        Collectors.mapping(OrderStatusHistoryResponse::from, Collectors.toList())
                ));

        return orders.stream()
                .map(order -> OrderResponse.from(order, historyByOrderId.getOrDefault(order.getId(), List.of())))
                .toList();
    }

    @Transactional(readOnly = true)
    public OrderResponse getOrderById(UUID orderId, AuthenticatedUser principal) {
        Order order = loadOrderOrThrow(orderId);
        assertShipperOwnershipIfApplicable(order, principal);
        List<OrderStatusHistoryResponse> history = loadHistoryResponses(order.getId());
        return OrderResponse.from(order, history);
    }

    @Transactional
    public OrderResponse createOrder(CreateOrderRequest request, AuthenticatedUser principal) {
        User creator = loadUserOrThrow(principal.userId());

        Order order = new Order();
        order.setTrackingCode(generateUniqueTrackingCode());
        order.setReceiverName(request.receiverName().trim());
        order.setReceiverPhone(request.receiverPhone().trim());
        order.setReceiverAddress(request.receiverAddress().trim());
        order.setWard(trimToNull(request.ward()));
        order.setDistrict(trimToNull(request.district()));
        order.setCity(trimToNull(request.city()));
        order.setItemDescription(trimToNull(request.itemDescription()));
        order.setCodAmount(request.codAmount() != null ? request.codAmount() : BigDecimal.ZERO);
        order.setDeliveryNote(trimToNull(request.deliveryNote()));
        order.setRawMessage(trimToNull(request.rawMessage()));
        order.setStatus(OrderStatus.PENDING);
        order.setCreatedBy(creator);

        Order savedOrder = orderRepository.save(order);
        OrderStatusHistory initialHistory = historyRepository.save(new OrderStatusHistory(
                savedOrder,
                null,
                OrderStatus.PENDING,
                "Tạo vận đơn mới",
                creator
        ));

        return OrderResponse.from(savedOrder, List.of(OrderStatusHistoryResponse.from(initialHistory)));
    }

    @Transactional
    public OrderResponse assignShipper(UUID orderId, AssignShipperRequest request, AuthenticatedUser principal) {
        Order order = loadOrderOrThrow(orderId);
        if (!stateMachine.canAssignShipper(order.getStatus())) {
            throw new AppException(
                    HttpStatus.BAD_REQUEST,
                    "INVALID_STATUS_FOR_ASSIGNMENT",
                    "Chỉ có thể phân công shipper khi đơn ở trạng thái PENDING, ASSIGNED hoặc FAILED"
            );
        }

        boolean isReassignFromAssigned = order.getStatus() == OrderStatus.ASSIGNED;
        if (isReassignFromAssigned) {
            if (principal.role() != UserRole.ADMIN) {
                throw new AppException(
                        HttpStatus.FORBIDDEN,
                        "FORBIDDEN_STATUS_TRANSITION",
                        "Chỉ điều phối viên (ADMIN) mới có quyền đổi tài xế phụ trách"
                );
            }
        } else {
            stateMachine.validateTransition(order.getStatus(), OrderStatus.ASSIGNED, principal.role());
        }

        Shipper shipper = shipperRepository.findById(request.shipperId())
                .orElseThrow(() -> new AppException(
                        HttpStatus.NOT_FOUND,
                        "SHIPPER_NOT_FOUND",
                        "Không tìm thấy shipper cần phân công"
                ));

        if (isReassignFromAssigned
                && order.getShipper() != null
                && order.getShipper().getId().equals(shipper.getId())) {
            throw new AppException(
                    HttpStatus.BAD_REQUEST,
                    "SAME_SHIPPER_ASSIGNED",
                    "Đơn hàng đã được phân công cho tài xế này rồi"
            );
        }

        if (!shipper.getUser().isActive()) {
            throw new AppException(
                    HttpStatus.BAD_REQUEST,
                    "SHIPPER_INACTIVE",
                    "Tài khoản shipper đang tạm khóa, không thể phân công đơn hàng"
            );
        }

        User actor = loadUserOrThrow(principal.userId());
        OrderStatus previousStatus = order.getStatus();
        String previousShipperName = order.getShipper() != null && order.getShipper().getUser() != null
                ? order.getShipper().getUser().getFullName()
                : "tài xế cũ";
        order.setShipper(shipper);
        order.setStatus(OrderStatus.ASSIGNED);

        Order savedOrder = orderRepository.save(order);
        String defaultNote = isReassignFromAssigned
                ? "Đổi tài xế từ " + previousShipperName + " sang " + shipper.getUser().getFullName()
                : "Phân công shipper " + shipper.getUser().getFullName();
        String note = StringUtils.hasText(request.note()) ? request.note().trim() : defaultNote;

        historyRepository.save(new OrderStatusHistory(
                savedOrder,
                previousStatus,
                OrderStatus.ASSIGNED,
                note,
                actor
        ));

        trackingCacheService.evict(savedOrder.getTrackingCode());
        return OrderResponse.from(savedOrder, loadHistoryResponses(savedOrder.getId()));
    }

    @Transactional
    public OrderResponse transitionStatus(
            UUID orderId,
            UpdateOrderStatusRequest request,
            AuthenticatedUser principal
    ) {
        Order order = loadOrderOrThrow(orderId);
        assertShipperOwnershipIfApplicable(order, principal);
        stateMachine.validateTransition(order.getStatus(), request.toStatus(), principal.role());

        boolean explicitReject = Boolean.TRUE.equals(request.explicitReject());
        if (request.toStatus() == OrderStatus.RETURNED) {
            stateMachine.validateReturnRule(order.getDeliveryAttempts(), explicitReject);
        }

        User actor = loadUserOrThrow(principal.userId());
        OrderStatus previousStatus = order.getStatus();
        order.setStatus(request.toStatus());
        if (request.toStatus() == OrderStatus.FAILED) {
            order.incrementDeliveryAttempts();
        }

        String normalizedNote = trimToNull(request.note());
        if (request.toStatus() == OrderStatus.RETURNED && explicitReject && normalizedNote == null) {
            normalizedNote = "Hoàn hàng sớm — khách từ chối nhận dứt khoát";
        }

        Order savedOrder = orderRepository.save(order);
        historyRepository.save(new OrderStatusHistory(
                savedOrder,
                previousStatus,
                request.toStatus(),
                normalizedNote,
                actor
        ));

        trackingCacheService.evict(savedOrder.getTrackingCode());
        return OrderResponse.from(savedOrder, loadHistoryResponses(savedOrder.getId()));
    }

    private Order loadOrderOrThrow(UUID orderId) {
        return orderRepository.findDetailById(orderId)
                .orElseThrow(() -> new AppException(
                        HttpStatus.NOT_FOUND,
                        "ORDER_NOT_FOUND",
                        "Không tìm thấy vận đơn"
                ));
    }

    private User loadUserOrThrow(UUID userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new AppException(
                        HttpStatus.UNAUTHORIZED,
                        "USER_NOT_FOUND",
                        "Không tìm thấy tài khoản người dùng đang thao tác"
                ));
    }

    private UUID resolveScopedShipperId(AuthenticatedUser principal) {
        if (principal.role() != UserRole.SHIPPER) {
            return null;
        }
        return resolveShipperProfile(principal.userId()).getId();
    }

    private void assertShipperOwnershipIfApplicable(Order order, AuthenticatedUser principal) {
        if (principal.role() != UserRole.SHIPPER) {
            return;
        }
        Shipper currentShipper = resolveShipperProfile(principal.userId());
        if (order.getShipper() == null || !order.getShipper().getId().equals(currentShipper.getId())) {
            throw new AppException(
                    HttpStatus.FORBIDDEN,
                    "ORDER_ACCESS_DENIED",
                    "Bạn không có quyền truy cập hoặc cập nhật vận đơn không thuộc về mình"
            );
        }
    }

    private Shipper resolveShipperProfile(UUID userId) {
        return shipperRepository.findByUserId(userId)
                .orElseThrow(() -> new AppException(
                        HttpStatus.FORBIDDEN,
                        "SHIPPER_PROFILE_NOT_FOUND",
                        "Không tìm thấy hồ sơ shipper tương ứng với tài khoản"
                ));
    }

    private List<OrderStatusHistoryResponse> loadHistoryResponses(UUID orderId) {
        return historyRepository.findByOrderIdOrderByCreatedAtAsc(orderId)
                .stream()
                .map(OrderStatusHistoryResponse::from)
                .toList();
    }

    private String generateUniqueTrackingCode() {
        String dateSegment = LocalDate.now(VIETNAM_ZONE).format(TRACKING_DATE_FORMAT);
        for (int attempt = 0; attempt < MAX_TRACKING_GENERATION_ATTEMPTS; attempt++) {
            String candidate = "LOG-" + dateSegment + "-" + randomSuffix(4);
            if (!orderRepository.existsByTrackingCode(candidate)) {
                return candidate;
            }
        }
        throw new AppException(
                HttpStatus.INTERNAL_SERVER_ERROR,
                "TRACKING_CODE_GENERATION_FAILED",
                "Không thể tạo mã vận đơn duy nhất, vui lòng thử lại"
        );
    }

    private String randomSuffix(int length) {
        StringBuilder builder = new StringBuilder(length);
        for (int i = 0; i < length; i++) {
            int index = secureRandom.nextInt(TRACKING_ALPHABET.length());
            builder.append(TRACKING_ALPHABET.charAt(index));
        }
        return builder.toString();
    }

    private static String trimToNull(String value) {
        if (!StringUtils.hasText(value)) {
            return null;
        }
        return value.trim();
    }
}
