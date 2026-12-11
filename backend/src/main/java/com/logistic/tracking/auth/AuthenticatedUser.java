package com.logistic.tracking.auth;

import com.logistic.tracking.user.UserRole;

import java.time.Instant;
import java.util.UUID;

public record AuthenticatedUser(
        UUID userId,
        String email,
        String fullName,
        UserRole role,
        String tokenJti,
        Instant tokenExpiration
) {
}
