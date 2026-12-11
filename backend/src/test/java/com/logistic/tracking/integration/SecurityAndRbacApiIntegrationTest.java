package com.logistic.tracking.integration;

import com.logistic.tracking.ai.AiController;
import com.logistic.tracking.ai.IncidentSummaryService;
import com.logistic.tracking.ai.OrderExtractionService;
import com.logistic.tracking.auth.AuthController;
import com.logistic.tracking.auth.AuthService;
import com.logistic.tracking.auth.JwtAuthenticationFilter;
import com.logistic.tracking.auth.JwtService;
import com.logistic.tracking.auth.TokenBlacklistService;
import com.logistic.tracking.common.exception.GlobalExceptionHandler;
import com.logistic.tracking.config.SecurityConfig;
import com.logistic.tracking.dashboard.DashboardController;
import com.logistic.tracking.dashboard.DashboardPeriod;
import com.logistic.tracking.dashboard.DashboardService;
import com.logistic.tracking.dashboard.dto.DashboardSummaryResponse;
import com.logistic.tracking.incident.IncidentController;
import com.logistic.tracking.incident.IncidentService;
import com.logistic.tracking.order.OrderController;
import com.logistic.tracking.order.OrderService;
import com.logistic.tracking.order.OrderStatus;
import com.logistic.tracking.shipper.ShipperController;
import com.logistic.tracking.shipper.ShipperService;
import com.logistic.tracking.tracking.PublicTrackingController;
import com.logistic.tracking.tracking.PublicTrackingService;
import com.logistic.tracking.tracking.dto.PublicTrackingResponse;
import com.logistic.tracking.user.User;
import com.logistic.tracking.user.UserRole;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = {
        AuthController.class,
        OrderController.class,
        ShipperController.class,
        IncidentController.class,
        PublicTrackingController.class,
        AiController.class,
        DashboardController.class
})
@Import({
        SecurityConfig.class,
        JwtAuthenticationFilter.class,
        JwtService.class,
        GlobalExceptionHandler.class
})
@TestPropertySource(properties = {
        "app.jwt.secret=integration-test-super-secret-key-at-least-32-chars",
        "app.jwt.expiration-ms=3600000",
        "app.cors.allowed-origins=http://localhost:5173"
})
class SecurityAndRbacApiIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtService jwtService;

    @MockitoBean
    private TokenBlacklistService tokenBlacklistService;
    @MockitoBean
    private AuthService authService;
    @MockitoBean
    private OrderService orderService;
    @MockitoBean
    private ShipperService shipperService;
    @MockitoBean
    private IncidentService incidentService;
    @MockitoBean
    private PublicTrackingService publicTrackingService;
    @MockitoBean
    private OrderExtractionService orderExtractionService;
    @MockitoBean
    private IncidentSummaryService incidentSummaryService;
    @MockitoBean
    private DashboardService dashboardService;

    private String adminToken;
    private String shipperToken;

    @BeforeEach
    void setUp() {
        when(tokenBlacklistService.isBlacklisted(anyString())).thenReturn(false);

        User admin = new User();
        admin.setId(UUID.randomUUID());
        admin.setEmail("admin@logistic.local");
        admin.setFullName("Nguyễn Quản Trị");
        admin.setRole(UserRole.ADMIN);

        User shipper = new User();
        shipper.setId(UUID.randomUUID());
        shipper.setEmail("shipper1@logistic.local");
        shipper.setFullName("Trần Văn Giao");
        shipper.setRole(UserRole.SHIPPER);

        adminToken = jwtService.generateToken(admin);
        shipperToken = jwtService.generateToken(shipper);
    }

    @Test
    void qaSec01_unauthenticatedProtectedEndpoints_return401UnauthorizedJson() throws Exception {
        mockMvc.perform(get("/api/orders"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.error.code").value("UNAUTHORIZED"));

        mockMvc.perform(get("/api/shippers"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/incidents"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/ai/extract-order")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rawMessage\":\"test\"}"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/dashboard/summary"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void qaSec02_tamperedJwtToken_returns401Unauthorized() throws Exception {
        mockMvc.perform(get("/api/orders")
                        .header("Authorization", "Bearer invalid.jwt.token"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error.code").value("UNAUTHORIZED"));
    }

    @Test
    void qaSec03_blacklistedJwtAfterLogout_returns401Unauthorized() throws Exception {
        String jti = jwtService.parseToken(adminToken).getId();
        when(tokenBlacklistService.isBlacklisted(jti)).thenReturn(true);

        mockMvc.perform(get("/api/orders")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error.code").value("UNAUTHORIZED"));
    }

    @Test
    void qaSec04_shipperCallingAdminOnlyEndpoints_returns403Forbidden() throws Exception {
        UUID anyId = UUID.randomUUID();

        mockMvc.perform(post("/api/orders")
                        .header("Authorization", "Bearer " + shipperToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "receiverName": "Khách A",
                                  "receiverPhone": "0909111222",
                                  "receiverAddress": "12 Lê Lợi"
                                }
                                """))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error.code").value("FORBIDDEN"));

        mockMvc.perform(patch("/api/orders/{id}/assign", anyId)
                        .header("Authorization", "Bearer " + shipperToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"shipperId\":\"" + UUID.randomUUID() + "\"}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/shippers")
                        .header("Authorization", "Bearer " + shipperToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "email": "new@logistic.local",
                                  "password": "Password123",
                                  "fullName": "Shipper Mới",
                                  "phone": "0908111222",
                                  "vehicleType": "Xe máy",
                                  "licensePlate": "59X1-99999",
                                  "currentArea": "Quận 1"
                                }
                                """))
                .andExpect(status().isForbidden());

        mockMvc.perform(patch("/api/incidents/{id}", anyId)
                        .header("Authorization", "Bearer " + shipperToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"RESOLVED\"}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/ai/extract-order")
                        .header("Authorization", "Bearer " + shipperToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rawMessage\":\"gui a nam 0909111222\"}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/dashboard/summary")
                        .header("Authorization", "Bearer " + shipperToken))
                .andExpect(status().isForbidden());
    }

    @Test
    void qaSec05_publicTrackingWithoutAuth_returns200MaskedData() throws Exception {
        PublicTrackingResponse masked = new PublicTrackingResponse(
                "LOG-20261211-PUB1",
                OrderStatus.IN_TRANSIT,
                "Nguyễn Thị Lan",
                "091****678",
                "Quận 1, TP. Hồ Chí Minh",
                "3 hộp bánh",
                BigDecimal.valueOf(450000),
                "Trần Văn Giao",
                Instant.now(),
                List.of()
        );
        when(publicTrackingService.trackByCode("LOG-20261211-PUB1")).thenReturn(masked);

        mockMvc.perform(get("/api/public/track/{code}", "LOG-20261211-PUB1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.maskedPhone").value("091****678"))
                .andExpect(jsonPath("$.data.maskedArea").value("Quận 1, TP. Hồ Chí Minh"));
    }

    @Test
    void qaSec06_publicLoginEndpointWithoutAuth_validatesEmptyCredentialsWith400() throws Exception {
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"\",\"password\":\"\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.error.code").value("VALIDATION_ERROR"));
    }

    @Test
    void qaSec07_adminAccessingDashboardSummary_returns200() throws Exception {
        DashboardSummaryResponse summary = new DashboardSummaryResponse(
                DashboardPeriod.TODAY, 12, 4, 7, 1, 1, 0,
                87.5, "7/8 đơn hoàn tất hôm nay", "2 tài xế đang trên tuyến",
                BigDecimal.valueOf(2500000), 50, 25, 67,
                List.of(), List.of(), List.of(), List.of(), List.of()
        );
        when(dashboardService.getSummary(DashboardPeriod.TODAY)).thenReturn(summary);

        mockMvc.perform(get("/api/dashboard/summary")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.totalOrders").value(12))
                .andExpect(jsonPath("$.data.successRate").value(87.5));
    }

    @Test
    void qaSec08_shipperAccessingScopedOrdersAndIncidents_returns200() throws Exception {
        when(orderService.listOrders(any(), any(), any())).thenReturn(List.of());
        when(incidentService.listIncidents(any(), any(), any(), any(), any(), any())).thenReturn(List.of());

        mockMvc.perform(get("/api/orders")
                        .header("Authorization", "Bearer " + shipperToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true));

        mockMvc.perform(get("/api/incidents")
                        .header("Authorization", "Bearer " + shipperToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true));
    }
}
