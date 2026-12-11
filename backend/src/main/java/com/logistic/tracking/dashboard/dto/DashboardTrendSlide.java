package com.logistic.tracking.dashboard.dto;

import java.util.List;

public record DashboardTrendSlide(
        String id,
        String label,
        String valueText,
        String deltaText,
        String color,
        List<Double> points
) {
}
