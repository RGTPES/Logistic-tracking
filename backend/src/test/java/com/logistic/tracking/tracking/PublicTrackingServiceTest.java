package com.logistic.tracking.tracking;

import com.logistic.tracking.common.exception.AppException;
import com.logistic.tracking.order.Order;
import com.logistic.tracking.order.OrderRepository;
import com.logistic.tracking.order.OrderStatus;
import com.logistic.tracking.order.OrderStatusHistory;
import com.logistic.tracking.order.OrderStatusHistoryRepository;
import com.logistic.tracking.shipper.Shipper;
import com.logistic.tracking.tracking.dto.PublicTrackingResponse;
import com.logistic.tracking.user.User;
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
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PublicTrackingServiceTest {

    @Mock
    private OrderRepository orderRepository;
    @Mock
    private OrderStatusHistoryRepository historyRepository;
    @Mock
    private TrackingCacheService trackingCacheService;

    private PublicTrackingService publicTrackingService;

    @BeforeEach
    void setUp() {
        publicTrackingService = new PublicTrackingService(
                orderRepository,
                historyRepository,
                trackingCacheService
        );
    }

    @Test
    void trackByCode_returnsCachedResponseWithoutHittingDatabase() {
        PublicTrackingResponse cached = new PublicTrackingResponse(
                "LOG-20261209-CACH",
                OrderStatus.DELIVERED,
                "Khách Cache",
                "090****111",
                "Quận 3, TP.HCM",
                "Sách",
                BigDecimal.ZERO,
                "Shipper Cache",
                Instant.now(),
                List.of()
        );
        when(trackingCacheService.get("LOG-20261209-CACH")).thenReturn(Optional.of(cached));

        PublicTrackingResponse result = publicTrackingService.trackByCode("  LOG-20261209-CACH  ");

        assertEquals(cached, result);
        verify(orderRepository, never()).findDetailByTrackingCodeIgnoreCase(any());
        verify(historyRepository, never()).findByOrderIdOrderByCreatedAtAsc(any());
    }

    @Test
    void trackByCode_queriesDatabaseMasksPiiAndStoresInCacheOnMiss() {
        User admin = new User();
        admin.setId(UUID.randomUUID());
        admin.setFullName("Admin Coordinator");
        admin.setRole(UserRole.ADMIN);

        User shipperUser = new User();
        shipperUser.setId(UUID.randomUUID());
        shipperUser.setFullName("Lê Minh Nhanh");
        shipperUser.setRole(UserRole.SHIPPER);

        Shipper shipper = new Shipper();
        shipper.setId(UUID.randomUUID());
        shipper.setUser(shipperUser);

        Order order = new Order();
        order.setId(UUID.randomUUID());
        order.setTrackingCode("LOG-20261209-MISS");
        order.setReceiverName("Nguyễn Thị Hương");
        order.setReceiverPhone("0912345678");
        order.setReceiverAddress("Số 123B Hẻm 45 Đường Lê Lợi");
        order.setWard("Phường Bến Thành");
        order.setDistrict("Quận 1");
        order.setCity("TP.HCM");
        order.setItemDescription("Laptop");
        order.setCodAmount(BigDecimal.valueOf(1500000));
        order.setStatus(OrderStatus.IN_TRANSIT);
        order.setShipper(shipper);
        order.setCreatedBy(admin);
        order.setUpdatedAt(Instant.now());

        OrderStatusHistory h1 = new OrderStatusHistory(order, null, OrderStatus.PENDING, "Tạo vận đơn mới", admin);

        when(trackingCacheService.get("LOG-20261209-MISS")).thenReturn(Optional.empty());
        when(orderRepository.findDetailByTrackingCodeIgnoreCase("LOG-20261209-MISS"))
                .thenReturn(Optional.of(order));
        when(historyRepository.findByOrderIdOrderByCreatedAtAsc(order.getId()))
                .thenReturn(List.of(h1));

        PublicTrackingResponse result = publicTrackingService.trackByCode("LOG-20261209-MISS");

        assertEquals("LOG-20261209-MISS", result.trackingCode());
        assertEquals("091****678", result.maskedPhone());
        assertEquals("Quận 1, TP.HCM", result.maskedArea());
        assertFalse(result.maskedArea().contains("123B"));
        assertFalse(result.maskedArea().contains("Bến Thành"));
        assertEquals("Lê Minh Nhanh", result.shipperName());
        assertEquals(1, result.history().size());

        verify(trackingCacheService).put(eq("LOG-20261209-MISS"), eq(result));
    }

    @Test
    void trackByCode_throws404WhenNotFound() {
        when(trackingCacheService.get("LOG-NOT-FOUND")).thenReturn(Optional.empty());
        when(orderRepository.findDetailByTrackingCodeIgnoreCase("LOG-NOT-FOUND"))
                .thenReturn(Optional.empty());

        AppException ex = assertThrows(AppException.class,
                () -> publicTrackingService.trackByCode("LOG-NOT-FOUND"));

        assertEquals(HttpStatus.NOT_FOUND, ex.getStatus());
        assertEquals("TRACKING_CODE_NOT_FOUND", ex.getErrorCode());
    }
}
