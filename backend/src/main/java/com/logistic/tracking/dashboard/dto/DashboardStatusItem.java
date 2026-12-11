package com.logistic.tracking.dashboard.dto;

public record DashboardStatusItem(
        String status,
        String label,
        long count,
        String color
) {
}
