package com.logistic.tracking.auth.dto;

public record LoginResponse(
        String accessToken,
        AuthUserDto user
) {
}
