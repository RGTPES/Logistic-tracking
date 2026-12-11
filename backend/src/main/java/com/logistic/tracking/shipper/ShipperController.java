package com.logistic.tracking.shipper;

import com.logistic.tracking.common.api.ApiResponse;
import com.logistic.tracking.shipper.dto.CreateShipperRequest;
import com.logistic.tracking.shipper.dto.ShipperAssignedOrderResponse;
import com.logistic.tracking.shipper.dto.ShipperResponse;
import com.logistic.tracking.shipper.dto.UpdateShipperRequest;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/shippers")
@PreAuthorize("hasRole('ADMIN')")
@SecurityRequirement(name = "bearerAuth")
@Tag(name = "Shippers", description = "Quản lý tài xế giao hàng (chỉ Admin)")
public class ShipperController {

    private final ShipperService shipperService;

    public ShipperController(ShipperService shipperService) {
        this.shipperService = shipperService;
    }

    @GetMapping
    public ApiResponse<List<ShipperResponse>> listShippers(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) ShipperStatus status
    ) {
        return ApiResponse.ok(shipperService.listShippers(search, status));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<ShipperResponse> createShipper(@Valid @RequestBody CreateShipperRequest request) {
        return ApiResponse.ok(shipperService.createShipper(request));
    }

    @PatchMapping("/{id}")
    public ApiResponse<ShipperResponse> updateShipper(
            @PathVariable UUID id,
            @Valid @RequestBody UpdateShipperRequest request
    ) {
        return ApiResponse.ok(shipperService.updateShipper(id, request));
    }

    @PatchMapping("/{id}/toggle-active")
    public ApiResponse<ShipperResponse> toggleActive(@PathVariable UUID id) {
        return ApiResponse.ok(shipperService.toggleActive(id));
    }

    @GetMapping("/{id}/orders")
    public ApiResponse<List<ShipperAssignedOrderResponse>> getAssignedOrders(@PathVariable UUID id) {
        return ApiResponse.ok(shipperService.getAssignedOrders(id));
    }
}
