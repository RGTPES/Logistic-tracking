package com.logistic.tracking.dashboard;

import com.logistic.tracking.common.api.ApiResponse;
import com.logistic.tracking.dashboard.dto.DashboardSummaryResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/dashboard")
@SecurityRequirement(name = "bearerAuth")
@Tag(name = "Dashboard", description = "Coordinator KPI summary with Redis caching")
public class DashboardController {

    private final DashboardService dashboardService;

    public DashboardController(DashboardService dashboardService) {
        this.dashboardService = dashboardService;
    }

    @GetMapping("/summary")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Get real-time logistics KPI summary cached in Redis (30s TTL)")
    public ApiResponse<DashboardSummaryResponse> getSummary(
            @RequestParam(defaultValue = "TODAY") DashboardPeriod period
    ) {
        return ApiResponse.ok(dashboardService.getSummary(period));
    }
}
