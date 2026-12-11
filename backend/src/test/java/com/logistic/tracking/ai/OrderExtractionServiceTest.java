package com.logistic.tracking.ai;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.json.JsonMapper;
import com.logistic.tracking.ai.dto.ExtractOrderRequest;
import com.logistic.tracking.ai.dto.ExtractedOrderResponse;
import com.logistic.tracking.auth.AuthenticatedUser;
import com.logistic.tracking.common.exception.AppException;
import com.logistic.tracking.user.UserRole;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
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
class OrderExtractionServiceTest {

    @Mock
    private GeminiClientService geminiClientService;
    @Mock
    private AiRedisService aiRedisService;

    private ObjectMapper objectMapper;
    private OrderExtractionService orderExtractionService;
    private AuthenticatedUser adminPrincipal;

    @BeforeEach
    void setUp() {
        objectMapper = JsonMapper.builder().findAndAddModules().build();
        orderExtractionService = new OrderExtractionService(geminiClientService, aiRedisService, objectMapper);
        adminPrincipal = new AuthenticatedUser(
                UUID.randomUUID(),
                "admin@logistic.vn",
                "Admin Coordinator",
                UserRole.ADMIN,
                "jti-admin",
                Instant.now().plusSeconds(3600)
        );
    }

    @Test
    void extractOrder_returnsCachedResultWithoutCallingGemini() {
        String raw = "gui a nam 0909111222 12 tran hung dao q5 cod 350k";
        when(aiRedisService.sha256Hex(raw)).thenReturn("hash123");

        ExtractedOrderResponse cached = new ExtractedOrderResponse(
                "Anh Nam", "0909111222", "12 Trần Hưng Đạo",
                null, "Quận 5", "TP. Hồ Chí Minh", "2 áo",
                BigDecimal.valueOf(350000), null, List.of("ward"), AiConfidence.HIGH
        );
        when(aiRedisService.getCached("ai:extract:v2:hash123", ExtractedOrderResponse.class))
                .thenReturn(Optional.of(cached));

        ExtractedOrderResponse result = orderExtractionService.extractOrder(new ExtractOrderRequest(raw), adminPrincipal);

        assertEquals(cached, result);
        verify(aiRedisService).checkRateLimit(adminPrincipal.userId());
        verify(geminiClientService, never()).generateStructuredJson(anyString(), anyString(), anyMap());
    }

    @Test
    void extractOrder_callsGeminiNormalizesFieldsAndCachesOnMiss() {
        String raw = "  gui a nam 0909111222 12 tran hung dao q5 2 ao cod 350k  ";
        when(aiRedisService.sha256Hex(raw.trim())).thenReturn("hash456");
        when(aiRedisService.getCached("ai:extract:v2:hash456", ExtractedOrderResponse.class))
                .thenReturn(Optional.empty());

        String geminiJson = """
                {
                  "receiverName": "  Anh Nam ",
                  "receiverPhone": "0909111222",
                  "receiverAddress": "12 Trần Hưng Đạo",
                  "ward": "",
                  "district": "Quận 5",
                  "city": "TP. Hồ Chí Minh",
                  "itemDescription": "2 áo",
                  "codAmount": 350000,
                  "deliveryNote": "null",
                  "missingFields": [],
                  "confidence": "HIGH"
                }
                """;
        when(geminiClientService.generateStructuredJson(anyString(), anyString(), anyMap()))
                .thenReturn(geminiJson);

        ExtractedOrderResponse result = orderExtractionService.extractOrder(new ExtractOrderRequest(raw), adminPrincipal);

        assertEquals("Anh Nam", result.receiverName());
        assertEquals("0909111222", result.receiverPhone());
        assertNull(result.ward());
        assertNull(result.deliveryNote());
        assertEquals(BigDecimal.valueOf(350000), result.codAmount());
        assertEquals(List.of("ward"), result.missingFields());
        assertEquals(AiConfidence.HIGH, result.confidence());

        verify(aiRedisService).putCached(eq("ai:extract:v2:hash456"), eq(result));
    }

    @Test
    void extractOrder_retriesOnceOnMalformedJsonAndSucceedsOnSecondAttempt() {
        String raw = "giao chi lan 0912345678 q1";
        when(aiRedisService.sha256Hex(raw)).thenReturn("hash789");
        when(aiRedisService.getCached("ai:extract:v2:hash789", ExtractedOrderResponse.class))
                .thenReturn(Optional.empty());

        String validJson = """
                {
                  "receiverName": "Chị Lan",
                  "receiverPhone": "0912345678",
                  "receiverAddress": null,
                  "ward": null,
                  "district": "Quận 1",
                  "city": null,
                  "itemDescription": null,
                  "codAmount": null,
                  "deliveryNote": null,
                  "missingFields": ["receiverAddress", "ward", "city"],
                  "confidence": "MEDIUM"
                }
                """;
        when(geminiClientService.generateStructuredJson(anyString(), anyString(), anyMap()))
                .thenReturn("{invalid json", validJson);

        ExtractedOrderResponse result = orderExtractionService.extractOrder(new ExtractOrderRequest(raw), adminPrincipal);

        assertEquals("Chị Lan", result.receiverName());
        assertEquals(AiConfidence.MEDIUM, result.confidence());
        verify(geminiClientService, times(2)).generateStructuredJson(anyString(), anyString(), anyMap());
        verify(aiRedisService).putCached(eq("ai:extract:v2:hash789"), eq(result));
    }

    @Test
    void extractOrder_throws502WhenBothParseAttemptsFail() {
        String raw = "tin nhan bat ky";
        when(aiRedisService.sha256Hex(raw)).thenReturn("hasherr");
        when(aiRedisService.getCached("ai:extract:v2:hasherr", ExtractedOrderResponse.class))
                .thenReturn(Optional.empty());
        when(geminiClientService.generateStructuredJson(anyString(), anyString(), anyMap()))
                .thenReturn("not json 1", "not json 2");

        AppException ex = assertThrows(AppException.class,
                () -> orderExtractionService.extractOrder(new ExtractOrderRequest(raw), adminPrincipal));

        assertEquals(HttpStatus.BAD_GATEWAY, ex.getStatus());
        assertEquals("AI_INVALID_RESPONSE", ex.getErrorCode());
        verify(aiRedisService, never()).putCached(anyString(), any());
    }

    @Test
    void extractOrder_handlesGarbageTextWithLowConfidenceAndNullFields() {
        String raw = "hom nay troi dep qua di uong cafe nhe";
        when(aiRedisService.sha256Hex(raw)).thenReturn("hashgarbage");
        when(aiRedisService.getCached("ai:extract:v2:hashgarbage", ExtractedOrderResponse.class))
                .thenReturn(Optional.empty());
        when(geminiClientService.generateStructuredJson(anyString(), anyString(), anyMap()))
                .thenReturn("""
                        {
                          "receiverName": null,
                          "receiverPhone": null,
                          "receiverAddress": null,
                          "ward": null,
                          "district": null,
                          "city": null,
                          "itemDescription": null,
                          "codAmount": -100,
                          "deliveryNote": null,
                          "missingFields": [],
                          "confidence": null
                        }
                        """);

        ExtractedOrderResponse result = orderExtractionService.extractOrder(new ExtractOrderRequest(raw), adminPrincipal);

        assertNull(result.receiverName());
        assertNull(result.codAmount());
        assertEquals(AiConfidence.LOW, result.confidence());
        assertTrue(result.missingFields().containsAll(
                List.of("receiverName", "receiverPhone", "receiverAddress", "ward", "district", "city")
        ));
    }
}
