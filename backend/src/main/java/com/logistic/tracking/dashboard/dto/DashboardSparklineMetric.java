package com.logistic.tracking.dashboard.dto;

import java.util.List;

public record DashboardSparklineMetric(
        String id,
        String label,
        String valueText,
        String color,
        List<Double> points
) {
}
