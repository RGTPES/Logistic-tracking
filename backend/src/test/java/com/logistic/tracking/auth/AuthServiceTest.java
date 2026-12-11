package com.logistic.tracking.auth;

import com.logistic.tracking.auth.dto.LoginRequest;
import com.logistic.tracking.auth.dto.LoginResponse;
import com.logistic.tracking.common.exception.AppException;
import com.logistic.tracking.user.User;
import com.logistic.tracking.user.UserRepository;
import com.logistic.tracking.user.UserRole;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class AuthServiceTest {

    private UserRepository userRepository;
    private PasswordEncoder passwordEncoder;
    private JwtService jwtService;
    private TokenBlacklistService tokenBlacklistService;
    private AuthService authService;

    @BeforeEach
    void setUp() {
        userRepository = mock(UserRepository.class);
        passwordEncoder = new BCryptPasswordEncoder();
        jwtService = new JwtService("test-secret-key-for-logistic-tracking-at-least-32-chars", 3_600_000L);
        tokenBlacklistService = mock(TokenBlacklistService.class);
        authService = new AuthService(userRepository, passwordEncoder, jwtService, tokenBlacklistService);
    }

    @Test
    void login_returnsJwtAndUserWhenCredentialsValid() {
        User admin = createUser(true);
        when(userRepository.findByEmailIgnoreCase("admin@logistic.local")).thenReturn(Optional.of(admin));

        LoginResponse response = authService.login(new LoginRequest("admin@logistic.local", "Admin@123"));

        assertThat(response.accessToken()).isNotBlank();
        assertThat(response.user().email()).isEqualTo("admin@logistic.local");
        assertThat(response.user().role()).isEqualTo(UserRole.ADMIN);
    }

    @Test
    void login_throws401WhenPasswordInvalid() {
        User admin = createUser(true);
        when(userRepository.findByEmailIgnoreCase("admin@logistic.local")).thenReturn(Optional.of(admin));

        assertThatThrownBy(() -> authService.login(new LoginRequest("admin@logistic.local", "WrongPass")))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getStatus()).isEqualTo(HttpStatus.UNAUTHORIZED));
    }

    @Test
    void login_throws401WhenAccountLocked() {
        User locked = createUser(false);
        when(userRepository.findByEmailIgnoreCase("admin@logistic.local")).thenReturn(Optional.of(locked));

        assertThatThrownBy(() -> authService.login(new LoginRequest("admin@logistic.local", "Admin@123")))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> {
                    AppException appEx = (AppException) ex;
                    assertThat(appEx.getStatus()).isEqualTo(HttpStatus.UNAUTHORIZED);
                    assertThat(appEx.getErrorCode()).isEqualTo("ACCOUNT_LOCKED");
                });
    }

    @Test
    void logout_addsTokenJtiToBlacklist() {
        Instant exp = Instant.now().plusSeconds(600);
        AuthenticatedUser principal = new AuthenticatedUser(
                UUID.randomUUID(),
                "admin@logistic.local",
                "Nguyễn Quản Trị",
                UserRole.ADMIN,
                "jti-logout-1",
                exp
        );

        authService.logout(principal);

        verify(tokenBlacklistService).blacklist("jti-logout-1", exp);
    }

    private User createUser(boolean active) {
        User user = new User();
        user.setId(UUID.randomUUID());
        user.setEmail("admin@logistic.local");
        user.setPasswordHash(passwordEncoder.encode("Admin@123"));
        user.setFullName("Nguyễn Quản Trị");
        user.setPhone("0901000001");
        user.setRole(UserRole.ADMIN);
        user.setActive(active);
        return user;
    }
}
