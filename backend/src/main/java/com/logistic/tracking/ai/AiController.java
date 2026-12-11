package com.logistic.tracking.ai;

import com.logistic.tracking.ai.dto.ExtractOrderRequest;
import com.logistic.tracking.ai.dto.ExtractedOrderResponse;
import com.logistic.tracking.ai.dto.IncidentSummaryResponse;
import com.logistic.tracking.ai.dto.SummarizeIncidentsRequest;
import com.logistic.tracking.auth.AuthenticatedUser;
import com.logistic.tracking.common.api.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/ai")
@SecurityRequirement(name = "bearerAuth")
@Tag(name = "AI", description = "Gemini AI assisted order extraction and incident summarization")
public class AiController {

    private final OrderExtractionService orderExtractionService;
    private final IncidentSummaryService incidentSummaryService;

    public AiController(
            OrderExtractionService orderExtractionService,
            IncidentSummaryService incidentSummaryService
    ) {
        this.orderExtractionService = orderExtractionService;
        this.incidentSummaryService = incidentSummaryService;
    }

    @PostMapping("/extract-order")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Extract structured order fields from free-text Vietnamese customer message")
    public ApiResponse<ExtractedOrderResponse> extractOrder(
            @Valid @RequestBody ExtractOrderRequest request,
            @AuthenticationPrincipal AuthenticatedUser principal
    ) {
        return ApiResponse.ok(orderExtractionService.extractOrder(request, principal));
    }

    @PostMapping("/summarize-incidents")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Summarize delivery incidents with Gemini AI and persist history")
    public ApiResponse<IncidentSummaryResponse> summarizeIncidents(
            @RequestBody(required = false) SummarizeIncidentsRequest request,
            @AuthenticationPrincipal AuthenticatedUser principal
    ) {
        return ApiResponse.ok(incidentSummaryService.summarizeIncidents(request, principal));
    }

    @GetMapping("/summaries")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "List recent persisted AI incident summaries")
    public ApiResponse<List<IncidentSummaryResponse>> listRecentSummaries() {
        return ApiResponse.ok(incidentSummaryService.listRecentSummaries());
    }
}
