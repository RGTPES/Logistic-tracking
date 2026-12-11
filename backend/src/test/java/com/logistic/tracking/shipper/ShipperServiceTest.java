package com.logistic.tracking.shipper;

import com.logistic.tracking.common.exception.AppException;
import com.logistic.tracking.shipper.dto.CreateShipperRequest;
import com.logistic.tracking.shipper.dto.ShipperResponse;
import com.logistic.tracking.shipper.dto.UpdateShipperRequest;
import com.logistic.tracking.user.User;
import com.logistic.tracking.user.UserRepository;
import com.logistic.tracking.user.UserRole;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class ShipperServiceTest {

    private ShipperRepository shipperRepository;
    private UserRepository userRepository;
    private PasswordEncoder passwordEncoder;
    private JdbcTemplate jdbcTemplate;
    private ShipperService shipperService;

    @BeforeEach
    void setUp() {
        shipperRepository = mock(ShipperRepository.class);
        userRepository = mock(UserRepository.class);
        passwordEncoder = new BCryptPasswordEncoder();
        jdbcTemplate = mock(JdbcTemplate.class);
        shipperService = new ShipperService(shipperRepository, userRepository, passwordEncoder, jdbcTemplate);
    }

    @Test
    void createShipper_persistsUserAndShipperInAvailableStatus() {
        when(userRepository.existsByEmailIgnoreCase("shipper3@logistic.local")).thenReturn(false);
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            u.setId(UUID.randomUUID());
            u.setCreatedAt(Instant.now());
            return u;
        });
        when(shipperRepository.save(any(Shipper.class))).thenAnswer(inv -> {
            Shipper s = inv.getArgument(0);
            s.setId(UUID.randomUUID());
            s.setCreatedAt(Instant.now());
            return s;
        });

        ShipperResponse res = shipperService.createShipper(new CreateShipperRequest(
                "Phạm Quốc Bảo",
                "Shipper3@logistic.local",
                "Secret123",
                "0903456789",
                "Xe máy",
                "59t2-456.12",
                "Quận Bình Thạnh"
        ));

        assertThat(res.email()).isEqualTo("shipper3@logistic.local");
        assertThat(res.licensePlate()).isEqualTo("59T2-456.12");
        assertThat(res.status()).isEqualTo(ShipperStatus.AVAILABLE);
        assertThat(res.isActive()).isTrue();
    }

    @Test
    void createShipper_rejectsDuplicateEmailWith409Conflict() {
        when(userRepository.existsByEmailIgnoreCase("shipper1@logistic.local")).thenReturn(true);

        assertThatThrownBy(() -> shipperService.createShipper(new CreateShipperRequest(
                "Trùng Email",
                "shipper1@logistic.local",
                "Secret123",
                "0902000001",
                "Xe máy",
                "59X1-123.45",
                "Quận 1"
        )))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getStatus()).isEqualTo(HttpStatus.CONFLICT));
    }

    @Test
    void updateShipper_updatesUserAndShipperFields() {
        UUID shipperId = UUID.randomUUID();
        Shipper existing = buildShipper(shipperId, true, ShipperStatus.AVAILABLE);
        when(shipperRepository.findById(shipperId)).thenReturn(Optional.of(existing));
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));
        when(shipperRepository.save(any(Shipper.class))).thenAnswer(inv -> inv.getArgument(0));
        when(jdbcTemplate.queryForObject(anyString(), eq(Integer.class), eq(shipperId))).thenReturn(2);

        ShipperResponse updated = shipperService.updateShipper(shipperId, new UpdateShipperRequest(
                "Trần Văn Giao Mới",
                "0909888777",
                "Xe tải nhỏ",
                "51d-999.88",
                "Quận 3",
                ShipperStatus.BUSY
        ));

        assertThat(updated.fullName()).isEqualTo("Trần Văn Giao Mới");
        assertThat(updated.licensePlate()).isEqualTo("51D-999.88");
        assertThat(updated.status()).isEqualTo(ShipperStatus.BUSY);
        assertThat(updated.activeOrderCount()).isEqualTo(2);
    }

    @Test
    void toggleActive_lockingSetsStatusOfflineAndUnlockingRestoresActive() {
        UUID shipperId = UUID.randomUUID();
        Shipper existing = buildShipper(shipperId, true, ShipperStatus.AVAILABLE);
        when(shipperRepository.findById(shipperId)).thenReturn(Optional.of(existing));
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));
        when(shipperRepository.save(any(Shipper.class))).thenAnswer(inv -> inv.getArgument(0));
        when(jdbcTemplate.queryForObject(anyString(), eq(Integer.class), eq(shipperId))).thenReturn(0);

        ShipperResponse locked = shipperService.toggleActive(shipperId);
        assertThat(locked.isActive()).isFalse();
        assertThat(locked.status()).isEqualTo(ShipperStatus.OFFLINE);

        ShipperResponse unlocked = shipperService.toggleActive(shipperId);
        assertThat(unlocked.isActive()).isTrue();
    }

    private Shipper buildShipper(UUID shipperId, boolean active, ShipperStatus status) {
        User user = new User();
        user.setId(UUID.randomUUID());
        user.setEmail("shipper1@logistic.local");
        user.setFullName("Trần Văn Giao");
        user.setPhone("0902000001");
        user.setRole(UserRole.SHIPPER);
        user.setActive(active);
        user.setCreatedAt(Instant.now());

        Shipper shipper = new Shipper();
        shipper.setId(shipperId);
        shipper.setUser(user);
        shipper.setVehicleType("Xe máy");
        shipper.setLicensePlate("59X1-123.45");
        shipper.setCurrentArea("Quận 1");
        shipper.setStatus(status);
        shipper.setCreatedAt(Instant.now());
        return shipper;
    }
}
