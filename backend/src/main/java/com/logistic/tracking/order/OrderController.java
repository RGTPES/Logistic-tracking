package com.logistic.tracking.order;

import com.logistic.tracking.auth.AuthenticatedUser;
import com.logistic.tracking.common.api.ApiResponse;
import com.logistic.tracking.order.dto.AssignShipperRequest;
import com.logistic.tracking.order.dto.CreateOrderRequest;
import com.logistic.tracking.order.dto.OrderResponse;
import com.logistic.tracking.order.dto.UpdateOrderStatusRequest;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/orders")
@SecurityRequirement(name = "bearerAuth")
@Tag(name = "Orders", description = "Order lifecycle, assignment, and status updates")
public class OrderController {

    private final OrderService orderService;

    public OrderController(OrderService orderService) {
        this.orderService = orderService;
    }

    @GetMapping
    @Operation(summary = "List orders (Admin sees all; Shipper sees assigned orders only)")
    public ApiResponse<List<OrderResponse>> listOrders(
            @RequestParam(required = false) OrderStatus status,
            @RequestParam(required = false) String search,
            @AuthenticationPrincipal AuthenticatedUser principal
    ) {
        return ApiResponse.ok(orderService.listOrders(principal, status, search));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get order detail and timeline history")
    public ApiResponse<OrderResponse> getOrderById(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser principal
    ) {
        return ApiResponse.ok(orderService.getOrderById(id, principal));
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Create a new order in PENDING status (Admin only)")
    public ResponseEntity<ApiResponse<OrderResponse>> createOrder(
            @Valid @RequestBody CreateOrderRequest request,
            @AuthenticationPrincipal AuthenticatedUser principal
    ) {
        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(ApiResponse.ok(orderService.createOrder(request, principal)));
    }

    @PatchMapping("/{id}/assign")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Assign a shipper to a PENDING or FAILED order (Admin only)")
    public ApiResponse<OrderResponse> assignShipper(
            @PathVariable UUID id,
            @Valid @RequestBody AssignShipperRequest request,
            @AuthenticationPrincipal AuthenticatedUser principal
    ) {
        return ApiResponse.ok(orderService.assignShipper(id, request, principal));
    }

    @PatchMapping("/{id}/status")
    @Operation(summary = "Transition order status according to role-based state machine")
    public ApiResponse<OrderResponse> transitionStatus(
            @PathVariable UUID id,
            @Valid @RequestBody UpdateOrderStatusRequest request,
            @AuthenticationPrincipal AuthenticatedUser principal
    ) {
        return ApiResponse.ok(orderService.transitionStatus(id, request, principal));
    }
}
