package com.logistic.tracking.shipper;

import com.logistic.tracking.common.exception.AppException;
import com.logistic.tracking.shipper.dto.CreateShipperRequest;
import com.logistic.tracking.shipper.dto.ShipperAssignedOrderResponse;
import com.logistic.tracking.shipper.dto.ShipperResponse;
import com.logistic.tracking.shipper.dto.UpdateShipperRequest;
import com.logistic.tracking.user.User;
import com.logistic.tracking.user.UserRepository;
import com.logistic.tracking.user.UserRole;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Timestamp;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

@Service
public class ShipperService {

    private final ShipperRepository shipperRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JdbcTemplate jdbcTemplate;

    public ShipperService(
            ShipperRepository shipperRepository,
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            JdbcTemplate jdbcTemplate
    ) {
        this.shipperRepository = shipperRepository;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jdbcTemplate = jdbcTemplate;
    }

    @Transactional(readOnly = true)
    public List<ShipperResponse> listShippers(String search, ShipperStatus status) {
        List<Shipper> all = shipperRepository.findAllWithUserOrderByCreatedAtDesc();
        Map<UUID, Integer> countMap = fetchActiveOrderCounts();
        String q = search == null ? "" : search.trim().toLowerCase(Locale.ROOT);

        return all.stream()
                .filter(s -> status == null || s.getStatus() == status)
                .filter(s -> q.isEmpty() || matchesQuery(s, q))
                .map(s -> ShipperResponse.from(s, countMap.getOrDefault(s.getId(), 0)))
                .toList();
    }

    @Transactional
    public ShipperResponse createShipper(CreateShipperRequest request) {
        String normalizedEmail = request.email().trim().toLowerCase(Locale.ROOT);
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new AppException(
                    HttpStatus.CONFLICT,
                    "EMAIL_EXISTS",
                    "Email tài xế đã tồn tại trong hệ thống"
            );
        }

        User user = new User();
        user.setEmail(normalizedEmail);
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setFullName(request.fullName().trim());
        user.setPhone(request.phone().trim());
        user.setRole(UserRole.SHIPPER);
        user.setActive(true);
        User savedUser = userRepository.save(user);

        Shipper shipper = new Shipper();
        shipper.setUser(savedUser);
        shipper.setVehicleType(request.vehicleType().trim());
        shipper.setLicensePlate(request.licensePlate().trim().toUpperCase(Locale.ROOT));
        shipper.setCurrentArea(request.currentArea().trim());
        shipper.setStatus(ShipperStatus.AVAILABLE);
        Shipper savedShipper = shipperRepository.save(shipper);

        return ShipperResponse.from(savedShipper, 0);
    }

    @Transactional
    public ShipperResponse updateShipper(UUID id, UpdateShipperRequest request) {
        Shipper shipper = shipperRepository.findById(id)
                .orElseThrow(() -> new AppException(
                        HttpStatus.NOT_FOUND,
                        "SHIPPER_NOT_FOUND",
                        "Không tìm thấy tài xế"
                ));

        User user = shipper.getUser();
        user.setFullName(request.fullName().trim());
        user.setPhone(request.phone().trim());
        userRepository.save(user);

        shipper.setVehicleType(request.vehicleType().trim());
        shipper.setLicensePlate(request.licensePlate().trim().toUpperCase(Locale.ROOT));
        shipper.setCurrentArea(request.currentArea().trim());
        shipper.setStatus(request.status());
        Shipper saved = shipperRepository.save(shipper);

        int activeCount = fetchActiveOrderCountForShipper(id);
        return ShipperResponse.from(saved, activeCount);
    }

    @Transactional
    public ShipperResponse toggleActive(UUID id) {
        Shipper shipper = shipperRepository.findById(id)
                .orElseThrow(() -> new AppException(
                        HttpStatus.NOT_FOUND,
                        "SHIPPER_NOT_FOUND",
                        "Không tìm thấy tài xế"
                ));

        User user = shipper.getUser();
        boolean nextActive = !user.isActive();
        user.setActive(nextActive);
        userRepository.save(user);

        if (!nextActive) {
            shipper.setStatus(ShipperStatus.OFFLINE);
            shipper = shipperRepository.save(shipper);
        }

        int activeCount = fetchActiveOrderCountForShipper(id);
        return ShipperResponse.from(shipper, activeCount);
    }

    @Transactional(readOnly = true)
    public List<ShipperAssignedOrderResponse> getAssignedOrders(UUID shipperId) {
        if (!shipperRepository.existsById(shipperId)) {
            throw new AppException(
                    HttpStatus.NOT_FOUND,
                    "SHIPPER_NOT_FOUND",
                    "Không tìm thấy tài xế"
            );
        }

        return jdbcTemplate.query(
                """
                SELECT id, tracking_code, receiver_name, COALESCE(district, city, '') AS district,
                       status, cod_amount, updated_at
                FROM orders
                WHERE shipper_id = ?
                  AND status IN ('ASSIGNED', 'PICKED_UP', 'IN_TRANSIT')
                ORDER BY updated_at DESC
                """,
                (rs, rowNum) -> {
                    Timestamp updatedTs = rs.getTimestamp("updated_at");
                    return new ShipperAssignedOrderResponse(
                            rs.getObject("id", UUID.class),
                            rs.getString("tracking_code"),
                            rs.getString("receiver_name"),
                            rs.getString("district"),
                            rs.getString("status"),
                            rs.getBigDecimal("cod_amount"),
                            updatedTs != null ? updatedTs.toInstant() : null
                    );
                },
                shipperId
        );
    }

    private boolean matchesQuery(Shipper shipper, String q) {
        User user = shipper.getUser();
        return containsIgnoreCase(user.getFullName(), q)
                || containsIgnoreCase(user.getEmail(), q)
                || containsIgnoreCase(user.getPhone(), q)
                || containsIgnoreCase(shipper.getLicensePlate(), q)
                || containsIgnoreCase(shipper.getCurrentArea(), q);
    }

    private static boolean containsIgnoreCase(String value, String lowerQuery) {
        return value != null && value.toLowerCase(Locale.ROOT).contains(lowerQuery);
    }

    private Map<UUID, Integer> fetchActiveOrderCounts() {
        Map<UUID, Integer> map = new HashMap<>();
        jdbcTemplate.query(
                """
                SELECT shipper_id, COUNT(*) AS cnt
                FROM orders
                WHERE shipper_id IS NOT NULL
                  AND status IN ('ASSIGNED', 'PICKED_UP', 'IN_TRANSIT')
                GROUP BY shipper_id
                """,
                rs -> {
                    UUID shipperId = rs.getObject("shipper_id", UUID.class);
                    int cnt = rs.getInt("cnt");
                    map.put(shipperId, cnt);
                }
        );
        return map;
    }

    private int fetchActiveOrderCountForShipper(UUID shipperId) {
        Integer count = jdbcTemplate.queryForObject(
                """
                SELECT COUNT(*) FROM orders
                WHERE shipper_id = ?
                  AND status IN ('ASSIGNED', 'PICKED_UP', 'IN_TRANSIT')
                """,
                Integer.class,
                shipperId
        );
        return count != null ? count : 0;
    }
}
