package com.logistic.tracking.tracking;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.json.JsonMapper;
import com.logistic.tracking.order.OrderStatus;
import com.logistic.tracking.tracking.dto.PublicTrackingResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TrackingCacheServiceTest {

    @Mock
    private StringRedisTemplate redisTemplate;
    @Mock
    private ValueOperations<String, String> valueOperations;

    private ObjectMapper objectMapper;
    private TrackingCacheService cacheService;

    @BeforeEach
    void setUp() {
        objectMapper = JsonMapper.builder().findAndAddModules().build();
        cacheService = new TrackingCacheService(redisTemplate, objectMapper, 60L);
    }

    @Test
    void get_returnsDeserializedResponseOnCacheHit() throws Exception {
        PublicTrackingResponse payload = sampleResponse();
        String json = objectMapper.writeValueAsString(payload);

        when(redisTemplate.opsForValue()).thenReturn(valueOperations);
        when(valueOperations.get("track:LOG-20261209-AB12")).thenReturn(json);

        Optional<PublicTrackingResponse> result = cacheService.get(" log-20261209-ab12 ");

        assertTrue(result.isPresent());
        assertEquals("LOG-20261209-AB12", result.get().trackingCode());
        assertEquals(OrderStatus.IN_TRANSIT, result.get().status());
    }

    @Test
    void get_returnsEmptyOnMissOrRedisException() {
        when(redisTemplate.opsForValue()).thenReturn(valueOperations);
        when(valueOperations.get("track:LOG-20261209-MISS")).thenReturn(null);
        assertTrue(cacheService.get("LOG-20261209-MISS").isEmpty());

        when(valueOperations.get("track:LOG-20261209-ERR")).thenThrow(new RuntimeException("Redis down"));
        assertTrue(cacheService.get("LOG-20261209-ERR").isEmpty());
    }

    @Test
    void put_storesSerializedJsonWithConfiguredTtl() {
        when(redisTemplate.opsForValue()).thenReturn(valueOperations);
        PublicTrackingResponse payload = sampleResponse();

        cacheService.put("log-20261209-ab12", payload);

        verify(valueOperations).set(
                eq("track:LOG-20261209-AB12"),
                any(String.class),
                eq(Duration.ofSeconds(60L))
        );
    }

    @Test
    void evict_normalizesTrackingCodeToUppercaseKey() {
        cacheService.evict("  log-20261209-ab12  ");
        verify(redisTemplate).delete("track:LOG-20261209-AB12");
    }

    private PublicTrackingResponse sampleResponse() {
        return new PublicTrackingResponse(
                "LOG-20261209-AB12",
                OrderStatus.IN_TRANSIT,
                "Nguyễn Văn A",
                "091****678",
                "Quận 1, TP.HCM",
                "Quần áo",
                BigDecimal.valueOf(200000),
                "Trần Văn Giao",
                Instant.parse("2026-12-09T10:00:00Z"),
                List.of()
        );
    }
}
