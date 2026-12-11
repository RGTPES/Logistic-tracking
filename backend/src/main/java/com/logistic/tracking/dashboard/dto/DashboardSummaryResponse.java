package com.logistic.tracking.dashboard.dto;

import com.logistic.tracking.dashboard.DashboardPeriod;

import java.math.BigDecimal;
import java.util.List;

public record DashboardSummaryResponse(
        DashboardPeriod period,
        long totalOrders,
        long inTransitOrders,
        long deliveredOrders,
        long failedOrders,
        long openIncidents,
        long highSeverityIncidents,
        double successRate,
        String successRateDelta,
        String inTransitDelta,
        BigDecimal totalCodAmount,
        int aiExtractedRate,
        int avgIncidentResolveMinutes,
        int completionProgress,
        List<DashboardStatusItem> statusDistribution,
        List<DashboardTrendSlide> trendSlides,
        List<DashboardSparklineMetric> sparklines,
        List<DashboardTimelineEvent> recentEvents,
        List<DashboardOpenIncident> recentIncidents
) {
}
