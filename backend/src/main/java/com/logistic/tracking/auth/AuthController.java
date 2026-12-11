package com.logistic.tracking.auth;

import com.logistic.tracking.auth.dto.AuthUserDto;
import com.logistic.tracking.auth.dto.LoginRequest;
import com.logistic.tracking.auth.dto.LoginResponse;
import com.logistic.tracking.common.api.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
@Tag(name = "Authentication", description = "Đăng nhập, đăng xuất (Redis blacklist) và thông tin phiên")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/login")
    public ApiResponse<LoginResponse> login(@Valid @RequestBody LoginRequest request) {
        return ApiResponse.ok(authService.login(request));
    }

    @GetMapping("/me")
    @SecurityRequirement(name = "bearerAuth")
    public ApiResponse<AuthUserDto> me(@AuthenticationPrincipal AuthenticatedUser principal) {
        return ApiResponse.ok(authService.getCurrentUser(principal.userId()));
    }

    @PostMapping("/logout")
    @SecurityRequirement(name = "bearerAuth")
    public ApiResponse<Map<String, String>> logout(@AuthenticationPrincipal AuthenticatedUser principal) {
        authService.logout(principal);
        return ApiResponse.ok(Map.of("message", "Đăng xuất thành công"));
    }
}
