package com.logistic.tracking.ai;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.json.JsonMapper;
import com.logistic.tracking.ai.dto.ExtractedOrderResponse;
import com.logistic.tracking.common.exception.AppException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;
import org.springframework.http.HttpStatus;

import java.math.BigDecimal;
import java.time.Duration;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AiRedisServiceTest {

    @Mock
    private StringRedisTemplate redisTemplate;
    @Mock
    private ValueOperations<String, String> valueOperations;

    private ObjectMapper objectMapper;
    private AiRedisService aiRedisService;

    @BeforeEach
    void setUp() {
        objectMapper = JsonMapper.builder().findAndAddModules().build();
        aiRedisService = new AiRedisService(redisTemplate, objectMapper, 900L, 10, 60L);
    }

    @Test
    void sha256Hex_producesDeterministic64CharLowercaseDigest() {
        String h1 = aiRedisService.sha256Hex("gui anh nam 0909111222");
        String h2 = aiRedisService.sha256Hex("gui anh nam 0909111222");

        assertEquals(64, h1.length());
        assertEquals(h1, h2);
        assertTrue(h1.matches("^[0-9a-f]{64}$"));
    }

    @Test
    void checkRateLimit_setsWindowTtlOnFirstRequestAndRejectsOverLimit() {
        UUID userId = UUID.randomUUID();
        String key = "ai:ratelimit:" + userId;

        when(redisTemplate.opsForValue()).thenReturn(valueOperations);
        when(valueOperations.increment(key)).thenReturn(1L, 11L);

        assertDoesNotThrow(() -> aiRedisService.checkRateLimit(userId));
        verify(redisTemplate).expire(key, Duration.ofSeconds(60L));

        AppException ex = assertThrows(AppException.class, () -> aiRedisService.checkRateLimit(userId));
        assertEquals(HttpStatus.TOO_MANY_REQUESTS, ex.getStatus());
        assertEquals("AI_RATE_LIMIT_EXCEEDED", ex.getErrorCode());
    }

    @Test
    void checkRateLimit_fallsBackGracefullyWhenRedisIsDown() {
        UUID userId = UUID.randomUUID();
        when(redisTemplate.opsForValue()).thenReturn(valueOperations);
        when(valueOperations.increment("ai:ratelimit:" + userId)).thenThrow(new RuntimeException("Redis down"));

        assertDoesNotThrow(() -> aiRedisService.checkRateLimit(userId));
    }

    @Test
    void getAndPutCached_readsWritesWithConfiguredTtl() throws Exception {
        ExtractedOrderResponse payload = new ExtractedOrderResponse(
                "Anh Nam",
                "0909111222",
                "12 Trần Hưng Đạo",
                null,
                "Quận 5",
                "TP. Hồ Chí Minh",
                "2 áo",
                BigDecimal.valueOf(350000),
                null,
                List.of("ward"),
                AiConfidence.HIGH
        );
        String json = objectMapper.writeValueAsString(payload);

        when(redisTemplate.opsForValue()).thenReturn(valueOperations);
        when(valueOperations.get("ai:extract:abc")).thenReturn(json);

        Optional<ExtractedOrderResponse> hit = aiRedisService.getCached("ai:extract:abc", ExtractedOrderResponse.class);
        assertTrue(hit.isPresent());
        assertEquals("Anh Nam", hit.get().receiverName());

        aiRedisService.putCached("ai:extract:abc", payload);
        verify(valueOperations).set(eq("ai:extract:abc"), any(String.class), eq(Duration.ofSeconds(900L)));
    }
}
