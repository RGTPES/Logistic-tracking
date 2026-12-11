package com.logistic.tracking.common.api;

public record ApiError(
        String code,
        String message,
        Object details
) {
}
