package com.logistic.tracking.dashboard.dto;

public record DashboardTimelineEvent(
        String id,
        String title,
        String detail,
        String timeText,
        String ringColor,
        boolean isNew
) {
}
