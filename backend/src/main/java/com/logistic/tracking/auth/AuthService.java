package com.logistic.tracking.auth;

import com.logistic.tracking.auth.dto.AuthUserDto;
import com.logistic.tracking.auth.dto.LoginRequest;
import com.logistic.tracking.auth.dto.LoginResponse;
import com.logistic.tracking.common.exception.AppException;
import com.logistic.tracking.user.User;
import com.logistic.tracking.user.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.util.UUID;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final TokenBlacklistService tokenBlacklistService;

    public AuthService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            TokenBlacklistService tokenBlacklistService
    ) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.tokenBlacklistService = tokenBlacklistService;
    }

    public LoginResponse login(LoginRequest request) {
        User user = userRepository.findByEmailIgnoreCase(request.email().trim())
                .orElseThrow(() -> new AppException(
                        HttpStatus.UNAUTHORIZED,
                        "INVALID_CREDENTIALS",
                        "Email hoặc mật khẩu không đúng"
                ));

        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new AppException(
                    HttpStatus.UNAUTHORIZED,
                    "INVALID_CREDENTIALS",
                    "Email hoặc mật khẩu không đúng"
            );
        }

        if (!user.isActive()) {
            throw new AppException(
                    HttpStatus.UNAUTHORIZED,
                    "ACCOUNT_LOCKED",
                    "Tài khoản đã bị khóa. Vui lòng liên hệ điều phối viên."
            );
        }

        String token = jwtService.generateToken(user);
        return new LoginResponse(token, AuthUserDto.from(user));
    }

    public AuthUserDto getCurrentUser(UUID userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new AppException(
                        HttpStatus.UNAUTHORIZED,
                        "USER_NOT_FOUND",
                        "Không tìm thấy phiên người dùng"
                ));
        if (!user.isActive()) {
            throw new AppException(
                    HttpStatus.UNAUTHORIZED,
                    "ACCOUNT_LOCKED",
                    "Tài khoản đã bị khóa"
            );
        }
        return AuthUserDto.from(user);
    }

    public void logout(AuthenticatedUser principal) {
        if (principal == null) {
            return;
        }
        tokenBlacklistService.blacklist(principal.tokenJti(), principal.tokenExpiration());
    }
}
