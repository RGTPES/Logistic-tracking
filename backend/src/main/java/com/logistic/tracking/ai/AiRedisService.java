package com.logistic.tracking.ai;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.logistic.tracking.common.exception.AppException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.util.Optional;
import java.util.UUID;

/**
 * Handles Redis rate limiting and response caching for AI endpoints with graceful fallback.
 */
@Service
public class AiRedisService {

    private static final Logger log = LoggerFactory.getLogger(AiRedisService.class);
    private static final String RATE_LIMIT_PREFIX = "ai:ratelimit:";

    private final StringRedisTemplate redisTemplate;
    private final ObjectMapper objectMapper;
    private final long cacheTtlSeconds;
    private final int rateLimitMaxRequests;
    private final long rateLimitWindowSeconds;

    public AiRedisService(
            StringRedisTemplate redisTemplate,
            ObjectMapper objectMapper,
            @Value("${app.ai.cache-ttl-seconds:900}") long cacheTtlSeconds,
            @Value("${app.ai.rate-limit-max-requests:10}") int rateLimitMaxRequests,
            @Value("${app.ai.rate-limit-window-seconds:60}") long rateLimitWindowSeconds
    ) {
        this.redisTemplate = redisTemplate;
        this.objectMapper = objectMapper;
        this.cacheTtlSeconds = Math.max(cacheTtlSeconds, 1L);
        this.rateLimitMaxRequests = Math.max(rateLimitMaxRequests, 1);
        this.rateLimitWindowSeconds = Math.max(rateLimitWindowSeconds, 1L);
    }

    public String sha256Hex(String input) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(input.getBytes(StandardCharsets.UTF_8));
            StringBuilder hex = new StringBuilder(hash.length * 2);
            for (byte b : hash) {
                hex.append(Character.forDigit((b >> 4) & 0xF, 16));
                hex.append(Character.forDigit(b & 0xF, 16));
            }
            return hex.toString();
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 algorithm unavailable", ex);
        }
    }

    public void checkRateLimit(UUID userId) {
        if (userId == null) {
            return;
        }
        String key = RATE_LIMIT_PREFIX + userId;
        Long count;
        try {
            count = redisTemplate.opsForValue().increment(key);
            if (count != null && count == 1L) {
                redisTemplate.expire(key, Duration.ofSeconds(rateLimitWindowSeconds));
            }
        } catch (RuntimeException ex) {
            log.warn("Redis unavailable khi kiểm tra AI rate limit cho user {}, bỏ qua giới hạn tạm thời", userId, ex);
            return;
        }

        if (count != null && count > rateLimitMaxRequests) {
            throw new AppException(
                    HttpStatus.TOO_MANY_REQUESTS,
                    "AI_RATE_LIMIT_EXCEEDED",
                    "Bạn thao tác AI quá nhanh (tối đa " + rateLimitMaxRequests + " lần/"
                            + rateLimitWindowSeconds + " giây). Vui lòng đợi ít giây rồi thử lại."
            );
        }
    }

    public <T> Optional<T> getCached(String cacheKey, Class<T> type) {
        if (!StringUtils.hasText(cacheKey)) {
            return Optional.empty();
        }
        try {
            String raw = redisTemplate.opsForValue().get(cacheKey);
            if (!StringUtils.hasText(raw)) {
                return Optional.empty();
            }
            return Optional.of(objectMapper.readValue(raw, type));
        } catch (JsonProcessingException | RuntimeException ex) {
            log.warn("Không thể đọc AI cache key {} từ Redis, fallback gọi AI", cacheKey, ex);
            return Optional.empty();
        }
    }

    public void putCached(String cacheKey, Object value) {
        if (!StringUtils.hasText(cacheKey) || value == null) {
            return;
        }
        try {
            String json = objectMapper.writeValueAsString(value);
            redisTemplate.opsForValue().set(cacheKey, json, Duration.ofSeconds(cacheTtlSeconds));
        } catch (JsonProcessingException | RuntimeException ex) {
            log.warn("Không thể lưu AI cache key {} vào Redis", cacheKey, ex);
        }
    }
}
