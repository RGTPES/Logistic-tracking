package com.logistic.tracking.integration;

import com.logistic.tracking.ai.AiController;
import com.logistic.tracking.ai.IncidentSummaryService;
import com.logistic.tracking.ai.OrderExtractionService;
import com.logistic.tracking.auth.AuthController;
import com.logistic.tracking.auth.AuthService;
import com.logistic.tracking.auth.JwtAuthenticationFilter;
import com.logistic.tracking.auth.JwtService;
import com.logistic.tracking.auth.TokenBlacklistService;
import com.logistic.tracking.common.exception.AppException;
import com.logistic.tracking.common.exception.GlobalExceptionHandler;
import com.logistic.tracking.config.SecurityConfig;
import com.logistic.tracking.dashboard.DashboardController;
import com.logistic.tracking.dashboard.DashboardService;
import com.logistic.tracking.incident.IncidentController;
import com.logistic.tracking.incident.IncidentService;
import com.logistic.tracking.incident.IncidentSeverity;
import com.logistic.tracking.incident.IncidentStatus;
import com.logistic.tracking.incident.IncidentType;
import com.logistic.tracking.incident.dto.IncidentResponse;
import com.logistic.tracking.order.OrderController;
import com.logistic.tracking.order.OrderService;
import com.logistic.tracking.order.OrderStatus;
import com.logistic.tracking.order.dto.OrderResponse;
import com.logistic.tracking.order.dto.UpdateOrderStatusRequest;
import com.logistic.tracking.shipper.ShipperController;
import com.logistic.tracking.shipper.ShipperService;
import com.logistic.tracking.tracking.PublicTrackingController;
import com.logistic.tracking.tracking.PublicTrackingService;
import com.logistic.tracking.user.User;
import com.logistic.tracking.user.UserRole;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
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
class OrderIncidentAiApiIntegrationTest {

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
    void qaApi01_createOrderWithInvalidPayload_returns400ValidationFieldErrors() throws Exception {
        mockMvc.perform(post("/api/orders")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "receiverName": "",
                                  "receiverPhone": "",
                                  "receiverAddress": "12 Lê Lợi",
                                  "codAmount": -5000
                                }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.error.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.error.details.receiverName").exists())
                .andExpect(jsonPath("$.error.details.receiverPhone").exists())
                .andExpect(jsonPath("$.error.details.codAmount").exists());
    }

    @Test
    void qaApi02_createOrderAsAdminWithValidPayload_returns201AndDeliveryAttemptsZero() throws Exception {
        UUID orderId = UUID.randomUUID();
        OrderResponse created = new OrderResponse(
                orderId,
                "LOG-20261211-QA01",
                "Anh Nam",
                "0909111222",
                "12 Trần Hưng Đạo",
                null,
                "Quận 5",
                "TP. Hồ Chí Minh",
                "2 áo sơ mi",
                BigDecimal.valueOf(350000),
                null,
                "gui a nam",
                OrderStatus.PENDING,
                0,
                null,
                null,
                null,
                "Nguyễn Quản Trị",
                Instant.now(),
                Instant.now(),
                List.of()
        );
        when(orderService.createOrder(any(), any())).thenReturn(created);

        mockMvc.perform(post("/api/orders")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "receiverName": "Anh Nam",
                                  "receiverPhone": "0909111222",
                                  "receiverAddress": "12 Trần Hưng Đạo",
                                  "district": "Quận 5",
                                  "city": "TP. Hồ Chí Minh",
                                  "itemDescription": "2 áo sơ mi",
                                  "codAmount": 350000,
                                  "rawMessage": "gui a nam"
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.trackingCode").value("LOG-20261211-QA01"))
                .andExpect(jsonPath("$.data.deliveryAttempts").value(0));
    }

    @Test
    void qaApi03_assignShipperWithMissingShipperId_returns400ValidationError() throws Exception {
        mockMvc.perform(patch("/api/orders/{id}/assign", UUID.randomUUID())
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"note\":\"Giao nhanh\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.error.details.shipperId").exists());
    }

    @Test
    void qaApi04_transitionReturnedUnderThreeStrikes_returns400ThreeStrikeErrorJson() throws Exception {
        UUID orderId = UUID.randomUUID();
        when(orderService.transitionStatus(eq(orderId), any(), any()))
                .thenThrow(new AppException(
                        HttpStatus.BAD_REQUEST,
                        "RETURN_BLOCKED_THREE_STRIKE",
                        "Chưa đủ 3 lần giao thất bại (1/3)."
                ));

        mockMvc.perform(patch("/api/orders/{id}/status", orderId)
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"toStatus\":\"RETURNED\",\"explicitReject\":false}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.error.code").value("RETURN_BLOCKED_THREE_STRIKE"));
    }

    @Test
    void qaApi05_transitionReturnedWithExplicitReject_forwardsFlagAndReturns200() throws Exception {
        UUID orderId = UUID.randomUUID();
        OrderResponse returned = new OrderResponse(
                orderId, "LOG-20261211-RET1", "Khách B", "0908111333", "25 Lê Duẩn",
                null, "Quận 1", "TP.HCM", "1 túi xách", BigDecimal.ZERO,
                null, null, OrderStatus.RETURNED, 1, null, null, null,
                "Nguyễn Quản Trị", Instant.now(), Instant.now(), List.of()
        );
        when(orderService.transitionStatus(eq(orderId), any(), any())).thenReturn(returned);

        mockMvc.perform(patch("/api/orders/{id}/status", orderId)
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"toStatus\":\"RETURNED\",\"explicitReject\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("RETURNED"));

        verify(orderService).transitionStatus(
                eq(orderId),
                argThat((UpdateOrderStatusRequest req) ->
                        req.toStatus() == OrderStatus.RETURNED && Boolean.TRUE.equals(req.explicitReject())),
                any()
        );
    }

    @Test
    void qaApi06_createIncidentWithBlankDescription_returns400ValidationError() throws Exception {
        mockMvc.perform(post("/api/orders/{id}/incidents", UUID.randomUUID())
                        .header("Authorization", "Bearer " + shipperToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"incidentType\":\"WRONG_ADDRESS\",\"description\":\"   \"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.error.details.description").exists());
    }

    @Test
    void qaApi07_createIncidentAsShipperWithValidPayload_returns201Created() throws Exception {
        UUID orderId = UUID.randomUUID();
        IncidentResponse created = new IncidentResponse(
                UUID.randomUUID(),
                orderId,
                "LOG-20261211-INC1",
                UUID.randomUUID(),
                "Trần Văn Giao",
                "Trần Văn Giao",
                UserRole.SHIPPER,
                IncidentType.CUSTOMER_UNREACHABLE,
                IncidentSeverity.HIGH,
                "Khách không nghe máy 3 lần",
                IncidentStatus.OPEN,
                null,
                Instant.now(),
                null
        );
        when(incidentService.createIncident(eq(orderId), any(), any())).thenReturn(created);

        mockMvc.perform(post("/api/orders/{id}/incidents", orderId)
                        .header("Authorization", "Bearer " + shipperToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "incidentType": "CUSTOMER_UNREACHABLE",
                                  "severity": "HIGH",
                                  "description": "Khách không nghe máy 3 lần",
                                  "markOrderFailed": true
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.status").value("OPEN"))
                .andExpect(jsonPath("$.data.trackingCode").value("LOG-20261211-INC1"));
    }

    @Test
    void qaApi08_extractOrderWithBlankRawMessage_returns400ValidationError() throws Exception {
        mockMvc.perform(post("/api/ai/extract-order")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rawMessage\":\"\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.error.details.rawMessage").exists());
    }

    @Test
    void qaApi09_extractOrderWhenRateLimited_returns429TooManyRequests() throws Exception {
        when(orderExtractionService.extractOrder(any(), any()))
                .thenThrow(new AppException(
                        HttpStatus.TOO_MANY_REQUESTS,
                        "AI_RATE_LIMIT_EXCEEDED",
                        "Bạn thao tác AI quá nhanh"
                ));

        mockMvc.perform(post("/api/ai/extract-order")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rawMessage\":\"gui a nam 0909111222\"}"))
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.error.code").value("AI_RATE_LIMIT_EXCEEDED"));
    }

    @Test
    void qaApi10_publicTrackingUnknownCode_returns404NotFoundJson() throws Exception {
        when(publicTrackingService.trackByCode("LOG-UNKNOWN"))
                .thenThrow(new AppException(
                        HttpStatus.NOT_FOUND,
                        "TRACKING_CODE_NOT_FOUND",
                        "Không tìm thấy thông tin cho mã vận đơn LOG-UNKNOWN"
                ));

        mockMvc.perform(get("/api/public/track/{code}", "LOG-UNKNOWN"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.error.code").value("TRACKING_CODE_NOT_FOUND"));
    }
}
