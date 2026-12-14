package com.logistic.tracking.order;

import com.logistic.tracking.common.exception.AppException;
import com.logistic.tracking.user.UserRole;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

import java.util.EnumMap;
import java.util.EnumSet;
import java.util.Map;
import java.util.Set;

/**
 * Enforces allowed order status transitions and role permissions per SRS FR-C5.
 */
@Component
public class OrderStateMachine {

    public static final int MAX_FAILED_ATTEMPTS_BEFORE_RETURN = 3;

    private record TransitionKey(OrderStatus from, OrderStatus to) {
    }

    private final Map<OrderStatus, Set<OrderStatus>> allowedTargets;
    private final Map<TransitionKey, Set<UserRole>> allowedRoles;

    public OrderStateMachine() {
        EnumMap<OrderStatus, Set<OrderStatus>> targets = new EnumMap<>(OrderStatus.class);
        targets.put(OrderStatus.PENDING, EnumSet.of(OrderStatus.ASSIGNED, OrderStatus.CANCELLED));
        targets.put(OrderStatus.ASSIGNED, EnumSet.of(OrderStatus.PICKED_UP, OrderStatus.CANCELLED));
        targets.put(OrderStatus.PICKED_UP, EnumSet.of(OrderStatus.IN_TRANSIT, OrderStatus.FAILED));
        targets.put(OrderStatus.IN_TRANSIT, EnumSet.of(OrderStatus.DELIVERED, OrderStatus.FAILED));
        targets.put(OrderStatus.FAILED, EnumSet.of(OrderStatus.ASSIGNED, OrderStatus.RETURNED));
        targets.put(OrderStatus.DELIVERED, EnumSet.noneOf(OrderStatus.class));
        targets.put(OrderStatus.RETURNED, EnumSet.noneOf(OrderStatus.class));
        targets.put(OrderStatus.CANCELLED, EnumSet.noneOf(OrderStatus.class));
        this.allowedTargets = Map.copyOf(targets);

        Set<UserRole> adminOnly = EnumSet.of(UserRole.ADMIN);
        Set<UserRole> shipperOrAdmin = EnumSet.of(UserRole.SHIPPER, UserRole.ADMIN);

        this.allowedRoles = Map.of(
                new TransitionKey(OrderStatus.PENDING, OrderStatus.ASSIGNED), adminOnly,
                new TransitionKey(OrderStatus.PENDING, OrderStatus.CANCELLED), adminOnly,
                new TransitionKey(OrderStatus.ASSIGNED, OrderStatus.PICKED_UP), shipperOrAdmin,
                new TransitionKey(OrderStatus.ASSIGNED, OrderStatus.CANCELLED), adminOnly,
                new TransitionKey(OrderStatus.PICKED_UP, OrderStatus.IN_TRANSIT), shipperOrAdmin,
                new TransitionKey(OrderStatus.PICKED_UP, OrderStatus.FAILED), shipperOrAdmin,
                new TransitionKey(OrderStatus.IN_TRANSIT, OrderStatus.DELIVERED), shipperOrAdmin,
                new TransitionKey(OrderStatus.IN_TRANSIT, OrderStatus.FAILED), shipperOrAdmin,
                new TransitionKey(OrderStatus.FAILED, OrderStatus.ASSIGNED), adminOnly,
                new TransitionKey(OrderStatus.FAILED, OrderStatus.RETURNED), adminOnly
        );
    }

    public boolean canAssignShipper(OrderStatus currentStatus) {
        return currentStatus == OrderStatus.PENDING
                || currentStatus == OrderStatus.ASSIGNED
                || currentStatus == OrderStatus.FAILED;
    }

    public Set<OrderStatus> getAllowedTransitions(OrderStatus fromStatus) {
        if (fromStatus == null) {
            return Set.of();
        }
        return allowedTargets.getOrDefault(fromStatus, Set.of());
    }

    public void validateTransition(OrderStatus fromStatus, OrderStatus toStatus, UserRole actorRole) {
        if (fromStatus == null || toStatus == null || actorRole == null) {
            throw new AppException(HttpStatus.BAD_REQUEST, "INVALID_STATUS_TRANSITION",
                    "Trạng thái chuyển đổi hoặc vai trò người thao tác không hợp lệ");
        }
        if (fromStatus == toStatus) {
            throw new AppException(HttpStatus.BAD_REQUEST, "INVALID_STATUS_TRANSITION",
                    "Đơn hàng đang ở trạng thái " + toStatus.name());
        }
        Set<OrderStatus> targets = getAllowedTransitions(fromStatus);
        if (!targets.contains(toStatus)) {
            throw new AppException(HttpStatus.BAD_REQUEST, "INVALID_STATUS_TRANSITION",
                    "Không thể chuyển trạng thái đơn từ " + fromStatus.name() + " sang " + toStatus.name());
        }
        Set<UserRole> permittedRoles = allowedRoles.getOrDefault(new TransitionKey(fromStatus, toStatus), Set.of());
        if (!permittedRoles.contains(actorRole)) {
            throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN_STATUS_TRANSITION",
                    "Vai trò " + actorRole.name() + " không có quyền chuyển trạng thái từ "
                            + fromStatus.name() + " sang " + toStatus.name());
        }
    }

    public void validateReturnRule(int deliveryAttempts, boolean explicitReject) {
        if (deliveryAttempts < MAX_FAILED_ATTEMPTS_BEFORE_RETURN && !explicitReject) {
            throw new AppException(
                    HttpStatus.BAD_REQUEST,
                    "RETURN_BLOCKED_THREE_STRIKE",
                    "Chưa đủ 3 lần giao thất bại (" + deliveryAttempts + "/3). Vui lòng phân công giao lại hoặc xác nhận khách từ chối nhận hàng dứt khoát."
            );
        }
    }
}
