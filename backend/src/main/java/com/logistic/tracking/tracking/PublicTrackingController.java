package com.logistic.tracking.tracking;

import com.logistic.tracking.common.api.ApiResponse;
import com.logistic.tracking.tracking.dto.PublicTrackingResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/public")
@Tag(name = "Public Tracking", description = "Unauthenticated order tracking with Redis cache and PII masking")
public class PublicTrackingController {

    private final PublicTrackingService publicTrackingService;

    public PublicTrackingController(PublicTrackingService publicTrackingService) {
        this.publicTrackingService = publicTrackingService;
    }

    @GetMapping("/track/{trackingCode}")
    @Operation(summary = "Track order status and masked timeline by tracking code")
    public ApiResponse<PublicTrackingResponse> trackOrder(@PathVariable String trackingCode) {
        return ApiResponse.ok(publicTrackingService.trackByCode(trackingCode));
    }
}
