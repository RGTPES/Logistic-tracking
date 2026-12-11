package com.logistic.tracking.auth.dto;

import com.logistic.tracking.user.User;
import com.logistic.tracking.user.UserRole;

import java.util.UUID;

public record AuthUserDto(
        UUID id,
        String email,
        String fullName,
        String phone,
        UserRole role
) {
    public static AuthUserDto from(User user) {
        return new AuthUserDto(
                user.getId(),
                user.getEmail(),
                user.getFullName(),
                user.getPhone(),
                user.getRole()
        );
    }
}
