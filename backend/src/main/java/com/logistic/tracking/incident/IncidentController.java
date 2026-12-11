package com.logistic.tracking.incident;

import com.logistic.tracking.auth.AuthenticatedUser;
import com.logistic.tracking.common.api.ApiResponse;
import com.logistic.tracking.incident.dto.CreateIncidentRequest;
import com.logistic.tracking.incident.dto.IncidentResponse;
import com.logistic.tracking.incident.dto.UpdateIncidentRequest;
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
@RequestMapping("/api")
@SecurityRequirement(name = "bearerAuth")
@Tag(name = "Incidents", description = "Delivery incident reporting and coordinator resolution")
public class IncidentController {

    private final IncidentService incidentService;

    public IncidentController(IncidentService incidentService) {
        this.incidentService = incidentService;
    }

    @GetMapping("/incidents")
    @Operation(summary = "List incidents (Admin sees all; Shipper sees own order incidents)")
    public ApiResponse<List<IncidentResponse>> listIncidents(
            @RequestParam(required = false) UUID orderId,
            @RequestParam(required = false) IncidentStatus status,
            @RequestParam(required = false) IncidentSeverity severity,
            @RequestParam(required = false) IncidentType incidentType,
            @RequestParam(required = false) String search,
            @AuthenticationPrincipal AuthenticatedUser principal
    ) {
        return ApiResponse.ok(incidentService.listIncidents(
                principal,
                orderId,
                status,
                severity,
                incidentType,
                search
        ));
    }

    @PostMapping("/orders/{orderId}/incidents")
    @Operation(summary = "Report a delivery incident for an order (optionally marks order FAILED)")
    public ResponseEntity<ApiResponse<IncidentResponse>> createIncident(
            @PathVariable UUID orderId,
            @Valid @RequestBody CreateIncidentRequest request,
            @AuthenticationPrincipal AuthenticatedUser principal
    ) {
        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(ApiResponse.ok(incidentService.createIncident(orderId, request, principal)));
    }

    @PatchMapping("/incidents/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Update incident resolution status and note (Admin only)")
    public ApiResponse<IncidentResponse> updateIncident(
            @PathVariable UUID id,
            @Valid @RequestBody UpdateIncidentRequest request
    ) {
        return ApiResponse.ok(incidentService.updateIncident(id, request));
    }
}
