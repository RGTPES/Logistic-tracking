package com.logistic.tracking.health;

import com.logistic.tracking.common.api.ApiResponse;
import org.springframework.data.redis.connection.RedisConnection;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/health")
public class HealthController {

    private final JdbcTemplate jdbcTemplate;
    private final RedisConnectionFactory redisConnectionFactory;

    public HealthController(JdbcTemplate jdbcTemplate, RedisConnectionFactory redisConnectionFactory) {
        this.jdbcTemplate = jdbcTemplate;
        this.redisConnectionFactory = redisConnectionFactory;
    }

    @GetMapping
    public ApiResponse<HealthData> health() {
        ComponentStatus postgresStatus = checkPostgres();
        ComponentStatus redisStatus = checkRedis();

        boolean allUp = "UP".equals(postgresStatus.status()) && "UP".equals(redisStatus.status());
        HealthData data = new HealthData(
                allUp ? "UP" : "DEGRADED",
                "logistic-tracking-backend",
                postgresStatus,
                redisStatus
        );
        return ApiResponse.ok(data);
    }

    private ComponentStatus checkPostgres() {
        try {
            Integer result = jdbcTemplate.queryForObject("SELECT 1", Integer.class);
            if (result != null && result == 1) {
                return new ComponentStatus("UP", "PostgreSQL connection healthy");
            }
            return new ComponentStatus("DOWN", "Unexpected SELECT 1 response");
        } catch (Exception ex) {
            return new ComponentStatus("DOWN", ex.getMessage());
        }
    }

    private ComponentStatus checkRedis() {
        try (RedisConnection connection = redisConnectionFactory.getConnection()) {
            String pong = connection.ping();
            if ("PONG".equalsIgnoreCase(pong)) {
                return new ComponentStatus("UP", "Redis PING -> PONG");
            }
            return new ComponentStatus("DOWN", "Unexpected Redis PING response: " + pong);
        } catch (Exception ex) {
            return new ComponentStatus("DOWN", ex.getMessage());
        }
    }

    public record ComponentStatus(String status, String message) {
    }

    public record HealthData(
            String status,
            String service,
            ComponentStatus postgres,
            ComponentStatus redis
    ) {
    }
}
