package com.logistic.tracking.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Component
@ConditionalOnProperty(name = "app.seed.enabled", havingValue = "true", matchIfMissing = true)
public class DataSeeder implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DataSeeder.class);

    private final JdbcTemplate jdbcTemplate;
    private final PasswordEncoder passwordEncoder;

    public DataSeeder(JdbcTemplate jdbcTemplate, PasswordEncoder passwordEncoder) {
        this.jdbcTemplate = jdbcTemplate;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(String... args) {
        seedUserIfMissing(
                "admin@logistic.local",
                "Admin@123",
                "Nguyễn Quản Trị",
                "0901000001",
                "ADMIN"
        );

        UUID shipper1UserId = seedUserIfMissing(
                "shipper1@logistic.local",
                "Shipper@123",
                "Trần Văn Giao",
                "0902000001",
                "SHIPPER"
        );
        seedShipperProfileIfMissing(shipper1UserId, "Xe máy", "59X1-123.45", "Quận 1, TP.HCM");

        UUID shipper2UserId = seedUserIfMissing(
                "shipper2@logistic.local",
                "Shipper@123",
                "Lê Minh Nhanh",
                "0902000002",
                "SHIPPER"
        );
        seedShipperProfileIfMissing(shipper2UserId, "Xe tải nhỏ", "51D-678.90", "Quận 7, TP.HCM");

        log.info("DataSeeder verified initial ADMIN and SHIPPER demo accounts.");
    }

    private UUID seedUserIfMissing(String email, String rawPassword, String fullName, String phone, String role) {
        UUID existingId = jdbcTemplate.query(
                "SELECT id FROM users WHERE email = ?",
                rs -> rs.next() ? rs.getObject("id", UUID.class) : null,
                email
        );
        if (existingId != null) {
            return existingId;
        }

        UUID userId = UUID.randomUUID();
        jdbcTemplate.update(
                """
                INSERT INTO users (id, email, password_hash, full_name, phone, role, is_active)
                VALUES (?, ?, ?, ?, ?, ?, TRUE)
                """,
                userId,
                email,
                passwordEncoder.encode(rawPassword),
                fullName,
                phone,
                role
        );
        return userId;
    }

    private void seedShipperProfileIfMissing(UUID userId, String vehicleType, String licensePlate, String currentArea) {
        Integer count = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM shippers WHERE user_id = ?",
                Integer.class,
                userId
        );
        if (count != null && count > 0) {
            return;
        }

        jdbcTemplate.update(
                """
                INSERT INTO shippers (id, user_id, vehicle_type, license_plate, current_area, status)
                VALUES (?, ?, ?, ?, ?, 'AVAILABLE')
                """,
                UUID.randomUUID(),
                userId,
                vehicleType,
                licensePlate,
                currentArea
        );
    }
}
