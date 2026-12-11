package com.logistic.tracking.ai;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.json.JsonMapper;
import com.logistic.tracking.ai.dto.IncidentCauseGroup;
import com.logistic.tracking.ai.dto.IncidentCriticalCase;
import com.logistic.tracking.ai.dto.IncidentSummaryPayload;
import com.logistic.tracking.ai.dto.IncidentSummaryResponse;
import com.logistic.tracking.ai.dto.SummarizeIncidentsRequest;
import com.logistic.tracking.auth.AuthenticatedUser;
import com.logistic.tracking.common.exception.AppException;
import com.logistic.tracking.incident.Incident;
import com.logistic.tracking.incident.IncidentRepository;
import com.logistic.tracking.incident.IncidentSeverity;
import com.logistic.tracking.incident.IncidentStatus;
import com.logistic.tracking.incident.IncidentType;
import com.logistic.tracking.order.Order;
import com.logistic.tracking.shipper.Shipper;
import com.logistic.tracking.user.User;
import com.logistic.tracking.user.UserRepository;
import com.logistic.tracking.user.UserRole;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class IncidentSummaryServiceTest {

    @Mock
    private IncidentRepository incidentRepository;
    @Mock
    private AiIncidentSummaryRepository summaryRepository;
    @Mock
    private UserRepository userRepository;
    @Mock
    private GeminiClientService geminiClientService;
    @Mock
    private AiRedisService aiRedisService;

    private ObjectMapper objectMapper;
    private IncidentSummaryService summaryService;
    private User adminUser;
    private AuthenticatedUser adminPrincipal;

    @BeforeEach
    void setUp() {
        objectMapper = JsonMapper.builder().findAndAddModules().build();
        summaryService = new IncidentSummaryService(
                incidentRepository,
                summaryRepository,
                userRepository,
                geminiClientService,
                aiRedisService,
                objectMapper
        );

        adminUser = new User();
        adminUser.setId(UUID.randomUUID());
        adminUser.setEmail("admin@logistic.vn");
        adminUser.setFullName("Admin Coordinator");
        adminUser.setRole(UserRole.ADMIN);

        adminPrincipal = new AuthenticatedUser(
                adminUser.getId(), adminUser.getEmail(), adminUser.getFullName(),
                UserRole.ADMIN, "jti-admin", Instant.now().plusSeconds(3600)
        );
    }

    @Test
    void summarizeIncidents_returnsZeroSummaryWithoutCallingGeminiWhenNoIncidents() {
        when(incidentRepository.findForAiSummary(null, null, null, null, null, null, null))
                .thenReturn(List.of());

        IncidentSummaryResponse response = summaryService.summarizeIncidents(null, adminPrincipal);

        assertEquals("FILTER", response.scopeType());
        assertEquals(0, response.totalIncidents());
        assertTrue(response.topCauses().isEmpty());
        assertTrue(response.criticalCases().isEmpty());
        verify(aiRedisService, never()).checkRateLimit(any());
        verify(geminiClientService, never()).generateStructuredJson(anyString(), anyString(), anyMap());
        verify(summaryRepository, never()).save(any());
    }

    @Test
    void summarizeIncidents_returnsCachedSummaryOnRedisHit() {
        Incident inc = buildIncident("LOG-20261209-001", IncidentType.WRONG_ADDRESS, IncidentSeverity.HIGH);
        when(incidentRepository.findForAiSummary(null, null, null, null, null, null, null))
                .thenReturn(List.of(inc));
        when(aiRedisService.sha256Hex(anyString())).thenReturn("sumhash1");

        IncidentSummaryResponse cached = new IncidentSummaryResponse(
                UUID.randomUUID(),
                "FILTER",
                "Tất cả sự cố hiện tại",
                "Cached overview",
                1,
                List.of(new IncidentCauseGroup("Sai địa chỉ", 1, "Sai số nhà")),
                List.of(new IncidentCriticalCase("LOG-20261209-001", "Cần gọi lại khách")),
                List.of("Kiểm tra địa chỉ"),
                Instant.now()
        );
        when(aiRedisService.getCached("ai:summary:sumhash1", IncidentSummaryResponse.class))
                .thenReturn(Optional.of(cached));

        IncidentSummaryResponse result = summaryService.summarizeIncidents(null, adminPrincipal);

        assertEquals(cached, result);
        verify(aiRedisService).checkRateLimit(adminPrincipal.userId());
        verify(geminiClientService, never()).generateStructuredJson(anyString(), anyString(), anyMap());
        verify(summaryRepository, never()).save(any());
    }

    @Test
    void summarizeIncidents_callsGeminiGroundsHallucinatedTrackingCodesPersistsAndCaches() {
        Incident inc1 = buildIncident("LOG-20261209-0014", IncidentType.CUSTOMER_UNREACHABLE, IncidentSeverity.HIGH);
        Incident inc2 = buildIncident("LOG-20261209-0038", IncidentType.WRONG_ADDRESS, IncidentSeverity.MEDIUM);

        when(incidentRepository.findForAiSummary(null, null, null, null, null, null, null))
                .thenReturn(List.of(inc1, inc2));
        when(aiRedisService.sha256Hex(anyString())).thenReturn("sumhash2");
        when(aiRedisService.getCached("ai:summary:sumhash2", IncidentSummaryResponse.class))
                .thenReturn(Optional.empty());
        when(userRepository.findById(adminUser.getId())).thenReturn(Optional.of(adminUser));
        when(summaryRepository.save(any(AiIncidentSummary.class))).thenAnswer(inv -> {
            AiIncidentSummary entity = inv.getArgument(0);
            entity.setId(UUID.randomUUID());
            entity.setCreatedAt(Instant.now());
            return entity;
        });

        String geminiJson = """
                {
                  "overview": "Tổng hợp 2 sự cố nổi bật.",
                  "totalIncidents": 99,
                  "topCauses": [
                    {"category": "Khách không nghe máy", "count": 1, "summary": "Khách bận không nghe máy"},
                    {"category": "Sai địa chỉ", "count": 1, "summary": "Thiếu số hẻm"}
                  ],
                  "criticalCases": [
                    {"trackingCode": "log-20261209-0014", "reason": "Khách không nghe máy nhiều lần"},
                    {"trackingCode": "LOG-FAKE-9999", "reason": "Mã đơn ảo AI bịa ra"}
                  ],
                  "recommendedActions": ["Gọi xác nhận khung giờ nhận hàng trước khi giao."]
                }
                """;
        when(geminiClientService.generateStructuredJson(anyString(), anyString(), anyMap()))
                .thenReturn(geminiJson);

        IncidentSummaryResponse response = summaryService.summarizeIncidents(null, adminPrincipal);

        assertEquals("FILTER", response.scopeType());
        assertEquals(2, response.totalIncidents());
        assertEquals(1, response.criticalCases().size());
        assertEquals("LOG-20261209-0014", response.criticalCases().get(0).trackingCode());

        ArgumentCaptor<AiIncidentSummary> entityCaptor = ArgumentCaptor.forClass(AiIncidentSummary.class);
        verify(summaryRepository).save(entityCaptor.capture());
        assertEquals(AiSummaryScopeType.DATE_RANGE, entityCaptor.getValue().getScopeType());
        assertEquals(2, entityCaptor.getValue().getResultJson().totalIncidents());
        verify(aiRedisService).putCached(eq("ai:summary:sumhash2"), eq(response));
    }

    @Test
    void summarizeIncidents_retriesOnceOnMalformedJsonAndThrows502WhenBothFail() {
        UUID orderId = UUID.randomUUID();
        Incident inc = buildIncident("LOG-20261209-0055", IncidentType.DAMAGED_GOODS, IncidentSeverity.HIGH);

        when(incidentRepository.findForAiSummary(orderId, null, null, null, null, null, null))
                .thenReturn(List.of(inc));
        when(aiRedisService.sha256Hex(anyString())).thenReturn("sumhash3");
        when(aiRedisService.getCached("ai:summary:sumhash3", IncidentSummaryResponse.class))
                .thenReturn(Optional.empty());
        when(geminiClientService.generateStructuredJson(anyString(), anyString(), anyMap()))
                .thenReturn("broken-1", "broken-2");

        SummarizeIncidentsRequest req = new SummarizeIncidentsRequest(orderId, null, null, null, null, null, null, null);
        AppException ex = assertThrows(AppException.class,
                () -> summaryService.summarizeIncidents(req, adminPrincipal));

        assertEquals(HttpStatus.BAD_GATEWAY, ex.getStatus());
        assertEquals("AI_INVALID_RESPONSE", ex.getErrorCode());
        verify(geminiClientService, times(2)).generateStructuredJson(anyString(), anyString(), anyMap());
        verify(summaryRepository, never()).save(any());
    }

    @Test
    void listRecentSummaries_returnsMappedSummaries() {
        AiIncidentSummary saved = new AiIncidentSummary();
        saved.setId(UUID.randomUUID());
        saved.setScopeType(AiSummaryScopeType.ORDER);
        saved.setScopeParams(Map.of("orderId", UUID.randomUUID().toString()));
        saved.setResultJson(new IncidentSummaryPayload(
                "Đơn LOG-20261209-0014",
                "Đơn ghi nhận 1 sự cố.",
                1,
                List.of(new IncidentCauseGroup("Sai địa chỉ", 1, "Thiếu số nhà")),
                List.of(),
                List.of("Xác nhận lại địa chỉ")
        ));
        saved.setCreatedBy(adminUser);
        saved.setCreatedAt(Instant.now());

        when(summaryRepository.findTop20ByOrderByCreatedAtDesc()).thenReturn(List.of(saved));

        List<IncidentSummaryResponse> list = summaryService.listRecentSummaries();

        assertEquals(1, list.size());
        assertEquals("ORDER", list.get(0).scopeType());
        assertEquals(1, list.get(0).totalIncidents());
        assertEquals("Đơn LOG-20261209-0014", list.get(0).scopeLabel());
    }

    private Incident buildIncident(String trackingCode, IncidentType type, IncidentSeverity severity) {
        User shipperUser = new User();
        shipperUser.setId(UUID.randomUUID());
        shipperUser.setFullName("Trần Văn Giao");

        Shipper shipper = new Shipper();
        shipper.setId(UUID.randomUUID());
        shipper.setUser(shipperUser);

        Order order = new Order();
        order.setId(UUID.randomUUID());
        order.setTrackingCode(trackingCode);
        order.setShipper(shipper);

        Incident inc = new Incident();
        inc.setId(UUID.randomUUID());
        inc.setOrder(order);
        inc.setReportedBy(shipperUser);
        inc.setIncidentType(type);
        inc.setSeverity(severity);
        inc.setStatus(IncidentStatus.OPEN);
        inc.setDescription("Mô tả sự cố cho " + trackingCode);
        inc.setCreatedAt(Instant.now());
        return inc;
    }
}
