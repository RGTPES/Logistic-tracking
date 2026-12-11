package com.logistic.tracking.dashboard;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.json.JsonMapper;
import com.logistic.tracking.dashboard.dto.DashboardSummaryResponse;
import com.logistic.tracking.incident.Incident;
import com.logistic.tracking.incident.IncidentRepository;
import com.logistic.tracking.incident.IncidentSeverity;
import com.logistic.tracking.incident.IncidentStatus;
import com.logistic.tracking.incident.IncidentType;
import com.logistic.tracking.order.Order;
import com.logistic.tracking.order.OrderRepository;
import com.logistic.tracking.order.OrderStatus;
import com.logistic.tracking.order.OrderStatusHistory;
import com.logistic.tracking.order.OrderStatusHistoryRepository;
import com.logistic.tracking.shipper.Shipper;
import com.logistic.tracking.user.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Pageable;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DashboardServiceTest {

    @Mock
    private OrderRepository orderRepository;
    @Mock
    private OrderStatusHistoryRepository historyRepository;
    @Mock
    private IncidentRepository incidentRepository;
    @Mock
    private StringRedisTemplate redisTemplate;
    @Mock
    private ValueOperations<String, String> valueOperations;

    private ObjectMapper objectMapper;
    private DashboardService dashboardService;

    @BeforeEach
    void setUp() {
        objectMapper = JsonMapper.builder().findAndAddModules().build();
        dashboardService = new DashboardService(
                orderRepository,
                historyRepository,
                incidentRepository,
                redisTemplate,
                objectMapper,
                30L
        );
    }

    @Test
    void getSummary_returnsCachedSummaryWithoutQueryingRepositories() throws Exception {
        DashboardSummaryResponse cached = new DashboardSummaryResponse(
                DashboardPeriod.TODAY, 10, 3, 6, 1, 2, 1,
                85.7, "6/7 đơn hoàn tất hôm nay", "2 tài xế đang trên tuyến",
                BigDecimal.valueOf(1200000), 50, 20, 70,
                List.of(), List.of(), List.of(), List.of(), List.of()
        );
        when(redisTemplate.opsForValue()).thenReturn(valueOperations);
        when(valueOperations.get("dashboard:summary:TODAY"))
                .thenReturn(objectMapper.writeValueAsString(cached));

        DashboardSummaryResponse result = dashboardService.getSummary(DashboardPeriod.TODAY);

        assertEquals(10, result.totalOrders());
        assertEquals(85.7, result.successRate());
        verify(orderRepository, never()).findSince(any());
        verify(incidentRepository, never()).findRecentIncidents(any());
    }

    @Test
    void getSummary_computesRealKpisFromRepositoriesAndCachesResult() {
        when(redisTemplate.opsForValue()).thenReturn(valueOperations);
        when(valueOperations.get("dashboard:summary:WEEK")).thenReturn(null);

        User shipperUser = new User();
        shipperUser.setId(UUID.randomUUID());
        shipperUser.setFullName("Trần Văn Giao");

        Shipper shipper = new Shipper();
        shipper.setId(UUID.randomUUID());
        shipper.setUser(shipperUser);

        Instant now = Instant.now();
        Order o1 = buildOrder("LOG-001", OrderStatus.DELIVERED, BigDecimal.valueOf(500000), "tin nhan 1", shipper, now.minusSeconds(300));
        Order o2 = buildOrder("LOG-002", OrderStatus.IN_TRANSIT, BigDecimal.valueOf(300000), null, shipper, now.minusSeconds(200));
        Order o3 = buildOrder("LOG-003", OrderStatus.FAILED, BigDecimal.valueOf(200000), "tin nhan 2", shipper, now.minusSeconds(100));
        Order o4 = buildOrder("LOG-004", OrderStatus.CANCELLED, BigDecimal.valueOf(999000), null, null, now.minusSeconds(50));

        Incident openHigh = buildIncident(o3, IncidentType.WRONG_ADDRESS, IncidentSeverity.HIGH, IncidentStatus.OPEN, now.minusSeconds(120), null);
        Incident resolved = buildIncident(o1, IncidentType.WEATHER_TRAFFIC, IncidentSeverity.LOW, IncidentStatus.RESOLVED, now.minusSeconds(3600), now.minusSeconds(1800));

        OrderStatusHistory history = new OrderStatusHistory(o1, OrderStatus.IN_TRANSIT, OrderStatus.DELIVERED, "Đã giao", shipperUser);
        history.setId(UUID.randomUUID());

        when(orderRepository.findSince(any(Instant.class))).thenReturn(List.of(o1, o2, o3, o4));
        when(incidentRepository.findForAiSummary(eq(null), eq(null), any(Instant.class), eq(null), eq(null), eq(null), eq(null)))
                .thenReturn(List.of(openHigh, resolved));
        when(incidentRepository.findRecentIncidents(any(Pageable.class)))
                .thenReturn(List.of(openHigh, resolved));
        when(historyRepository.findRecentHistory(any(Pageable.class)))
                .thenReturn(List.of(history));

        DashboardSummaryResponse result = dashboardService.getSummary(DashboardPeriod.WEEK);

        assertEquals(DashboardPeriod.WEEK, result.period());
        assertEquals(4, result.totalOrders());
        assertEquals(1, result.inTransitOrders());
        assertEquals(1, result.deliveredOrders());
        assertEquals(2, result.failedOrders()); // FAILED + CANCELLED
        assertEquals(1, result.openIncidents());
        assertEquals(1, result.highSeverityIncidents());
        assertEquals(33.3, result.successRate()); // 1 / (1 + 2)
        assertEquals(BigDecimal.valueOf(1000000), result.totalCodAmount()); // excludes CANCELLED
        assertEquals(50, result.aiExtractedRate()); // 2 / 4 orders with rawMessage
        assertEquals(30, result.avgIncidentResolveMinutes()); // 1800s = 30m
        assertEquals(75, result.completionProgress()); // o1, o3, o4 = 3 / 4
        assertEquals(1, result.recentEvents().size());
        assertTrue(result.recentEvents().get(0).isNew());
        assertEquals(2, result.recentIncidents().size());
        assertEquals("Sai địa chỉ", result.recentIncidents().get(0).incidentType());

        verify(valueOperations).set(eq("dashboard:summary:WEEK"), anyString(), eq(Duration.ofSeconds(30L)));
    }

    @Test
    void getSummary_handlesEmptyDataAndRedisFailureGracefully() {
        when(redisTemplate.opsForValue()).thenThrow(new RuntimeException("Redis down"));
        when(orderRepository.findSince(any(Instant.class))).thenReturn(List.of());
        when(incidentRepository.findForAiSummary(any(), any(), any(), any(), any(), any(), any())).thenReturn(List.of());
        when(incidentRepository.findRecentIncidents(any(Pageable.class))).thenReturn(List.of());
        when(historyRepository.findRecentHistory(any(Pageable.class))).thenReturn(List.of());

        DashboardSummaryResponse result = dashboardService.getSummary(null);

        assertEquals(DashboardPeriod.TODAY, result.period());
        assertEquals(0, result.totalOrders());
        assertEquals(0.0, result.successRate());
        assertEquals(BigDecimal.ZERO, result.totalCodAmount());
        assertEquals(0, result.aiExtractedRate());
        assertEquals(0, result.avgIncidentResolveMinutes());
        assertEquals(0, result.completionProgress());
        assertFalse(Double.isNaN(result.successRate()));
    }

    private Order buildOrder(
            String trackingCode,
            OrderStatus status,
            BigDecimal cod,
            String rawMessage,
            Shipper shipper,
            Instant createdAt
    ) {
        Order order = new Order();
        order.setId(UUID.randomUUID());
        order.setTrackingCode(trackingCode);
        order.setStatus(status);
        order.setCodAmount(cod);
        order.setRawMessage(rawMessage);
        order.setShipper(shipper);
        order.setCreatedAt(createdAt);
        order.setUpdatedAt(createdAt);
        return order;
    }

    private Incident buildIncident(
            Order order,
            IncidentType type,
            IncidentSeverity severity,
            IncidentStatus status,
            Instant createdAt,
            Instant resolvedAt
    ) {
        Incident inc = new Incident();
        inc.setId(UUID.randomUUID());
        inc.setOrder(order);
        inc.setIncidentType(type);
        inc.setSeverity(severity);
        inc.setStatus(status);
        inc.setCreatedAt(createdAt);
        inc.setResolvedAt(resolvedAt);
        return inc;
    }
}
