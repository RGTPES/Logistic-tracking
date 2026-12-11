package com.logistic.tracking.tracking;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.logistic.tracking.tracking.dto.PublicTrackingResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.time.Duration;
import java.util.Locale;
import java.util.Optional;

/**
 * Provides Redis cache read, write (with TTL), and eviction for public tracking responses.
 */
@Service
public class TrackingCacheService {

    private static final Logger log = LoggerFactory.getLogger(TrackingCacheService.class);
    private static final String KEY_PREFIX = "track:";

    private final StringRedisTemplate redisTemplate;
    private final ObjectMapper objectMapper;
    private final long cacheTtlSeconds;

    public TrackingCacheService(
            StringRedisTemplate redisTemplate,
            ObjectMapper objectMapper,
            @Value("${app.tracking.cache-ttl-seconds:60}") long cacheTtlSeconds
    ) {
        this.redisTemplate = redisTemplate;
        this.objectMapper = objectMapper;
        this.cacheTtlSeconds = Math.max(cacheTtlSeconds, 1L);
    }

    public String buildCacheKey(String trackingCode) {
        return KEY_PREFIX + trackingCode.trim().toUpperCase(Locale.ROOT);
    }

    public Optional<PublicTrackingResponse> get(String trackingCode) {
        if (!StringUtils.hasText(trackingCode)) {
            return Optional.empty();
        }
        String cacheKey = buildCacheKey(trackingCode);
        try {
            String cachedJson = redisTemplate.opsForValue().get(cacheKey);
            if (!StringUtils.hasText(cachedJson)) {
                return Optional.empty();
            }
            return Optional.of(objectMapper.readValue(cachedJson, PublicTrackingResponse.class));
        } catch (JsonProcessingException | RuntimeException ex) {
            log.warn("Không thể đọc cache tracking {} từ Redis, fallback truy vấn PostgreSQL", cacheKey, ex);
            return Optional.empty();
        }
    }

    public void put(String trackingCode, PublicTrackingResponse response) {
        if (!StringUtils.hasText(trackingCode) || response == null) {
            return;
        }
        String cacheKey = buildCacheKey(trackingCode);
        try {
            String json = objectMapper.writeValueAsString(response);
            redisTemplate.opsForValue().set(cacheKey, json, Duration.ofSeconds(cacheTtlSeconds));
        } catch (JsonProcessingException | RuntimeException ex) {
            log.warn("Không thể lưu cache tracking {} vào Redis", cacheKey, ex);
        }
    }

    public void evict(String trackingCode) {
        if (!StringUtils.hasText(trackingCode)) {
            return;
        }
        String cacheKey = buildCacheKey(trackingCode);
        try {
            redisTemplate.delete(cacheKey);
        } catch (RuntimeException ex) {
            log.warn("Không thể xóa cache tracking {} trên Redis, tiếp tục xử lý từ PostgreSQL", cacheKey, ex);
        }
    }
}
