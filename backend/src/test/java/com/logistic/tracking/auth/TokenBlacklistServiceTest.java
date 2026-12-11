package com.logistic.tracking.auth;

import org.junit.jupiter.api.Test;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;

import java.time.Duration;
import java.time.Instant;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class TokenBlacklistServiceTest {

    @Test
    @SuppressWarnings("unchecked")
    void blacklistAndCheck_writesAndReadsRedisKeyWithRemainingTtl() {
        StringRedisTemplate redisTemplate = mock(StringRedisTemplate.class);
        ValueOperations<String, String> valueOps = mock(ValueOperations.class);
        when(redisTemplate.opsForValue()).thenReturn(valueOps);
        when(redisTemplate.hasKey("auth:blacklist:jti-123")).thenReturn(true);

        TokenBlacklistService service = new TokenBlacklistService(redisTemplate);
        service.blacklist("jti-123", Instant.now().plusSeconds(120));

        verify(valueOps).set(eq("auth:blacklist:jti-123"), eq("revoked"), any(Duration.class));
        assertThat(service.isBlacklisted("jti-123")).isTrue();
    }

    @Test
    void isBlacklisted_fallsBackGracefullyWhenRedisThrows() {
        StringRedisTemplate redisTemplate = mock(StringRedisTemplate.class);
        when(redisTemplate.hasKey("auth:blacklist:jti-err")).thenThrow(new RuntimeException("Redis down"));

        TokenBlacklistService service = new TokenBlacklistService(redisTemplate);

        assertThat(service.isBlacklisted("jti-err")).isFalse();
    }
}
