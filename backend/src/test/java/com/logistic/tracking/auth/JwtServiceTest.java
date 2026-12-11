package com.logistic.tracking.auth;

import com.logistic.tracking.user.User;
import com.logistic.tracking.user.UserRole;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import org.junit.jupiter.api.Test;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class JwtServiceTest {

    private static final String TEST_SECRET = "test-secret-key-for-logistic-tracking-at-least-32-chars";

    @Test
    void generateAndParseToken_returnsValidClaims() {
        JwtService jwtService = new JwtService(TEST_SECRET, 3_600_000L);
        User user = createSampleUser(UserRole.ADMIN);

        String token = jwtService.generateToken(user);
        Claims claims = jwtService.parseToken(token);

        assertThat(claims.getSubject()).isEqualTo(user.getId().toString());
        assertThat(claims.getId()).isNotBlank();
        assertThat(claims.get("email", String.class)).isEqualTo("admin@logistic.local");
        assertThat(claims.get("fullName", String.class)).isEqualTo("Nguyễn Quản Trị");
        assertThat(claims.get("role", String.class)).isEqualTo("ADMIN");
    }

    @Test
    void parseToken_rejectsTamperedToken() {
        JwtService jwtService = new JwtService(TEST_SECRET, 3_600_000L);
        User user = createSampleUser(UserRole.SHIPPER);
        String token = jwtService.generateToken(user);
        String tampered = token.substring(0, token.length() - 4) + "abcd";

        assertThatThrownBy(() -> jwtService.parseToken(tampered))
                .isInstanceOf(JwtException.class);
    }

    @Test
    void parseToken_rejectsExpiredToken() {
        JwtService jwtService = new JwtService(TEST_SECRET, -1000L);
        User user = createSampleUser(UserRole.ADMIN);
        String expiredToken = jwtService.generateToken(user);

        assertThatThrownBy(() -> jwtService.parseToken(expiredToken))
                .isInstanceOf(JwtException.class);
    }

    private User createSampleUser(UserRole role) {
        User user = new User();
        user.setId(UUID.randomUUID());
        user.setEmail("admin@logistic.local");
        user.setFullName("Nguyễn Quản Trị");
        user.setRole(role);
        user.setActive(true);
        return user;
    }
}
