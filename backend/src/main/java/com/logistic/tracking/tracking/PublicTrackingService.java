package com.logistic.tracking.tracking;

import com.logistic.tracking.common.exception.AppException;
import com.logistic.tracking.order.Order;
import com.logistic.tracking.order.OrderRepository;
import com.logistic.tracking.order.OrderStatusHistoryRepository;
import com.logistic.tracking.order.dto.OrderStatusHistoryResponse;
import com.logistic.tracking.shipper.Shipper;
import com.logistic.tracking.tracking.dto.PublicTrackingResponse;
import com.logistic.tracking.user.User;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.List;
import java.util.Optional;

@Service
public class PublicTrackingService {

    private final OrderRepository orderRepository;
    private final OrderStatusHistoryRepository historyRepository;
    private final TrackingCacheService trackingCacheService;

    public PublicTrackingService(
            OrderRepository orderRepository,
            OrderStatusHistoryRepository historyRepository,
            TrackingCacheService trackingCacheService
    ) {
        this.orderRepository = orderRepository;
        this.historyRepository = historyRepository;
        this.trackingCacheService = trackingCacheService;
    }

    @Transactional(readOnly = true)
    public PublicTrackingResponse trackByCode(String trackingCode) {
        if (!StringUtils.hasText(trackingCode)) {
            throw new AppException(
                    HttpStatus.BAD_REQUEST,
                    "INVALID_TRACKING_CODE",
                    "Vui lòng nhập mã vận đơn cần tra cứu"
            );
        }

        String normalizedCode = trackingCode.trim();
        Optional<PublicTrackingResponse> cached = trackingCacheService.get(normalizedCode);
        if (cached.isPresent()) {
            return cached.get();
        }

        Order order = orderRepository.findDetailByTrackingCodeIgnoreCase(normalizedCode)
                .orElseThrow(() -> new AppException(
                        HttpStatus.NOT_FOUND,
                        "TRACKING_CODE_NOT_FOUND",
                        "Không tìm thấy thông tin cho mã vận đơn " + normalizedCode
                ));

        List<OrderStatusHistoryResponse> history = historyRepository
                .findByOrderIdOrderByCreatedAtAsc(order.getId())
                .stream()
                .map(OrderStatusHistoryResponse::from)
                .toList();

        Shipper shipper = order.getShipper();
        User shipperUser = shipper != null ? shipper.getUser() : null;

        PublicTrackingResponse response = new PublicTrackingResponse(
                order.getTrackingCode(),
                order.getStatus(),
                order.getReceiverName(),
                TrackingMaskingUtils.maskPhoneNumber(order.getReceiverPhone()),
                TrackingMaskingUtils.maskAddressPublic(order.getDistrict(), order.getCity()),
                order.getItemDescription(),
                order.getCodAmount(),
                shipperUser != null ? shipperUser.getFullName() : null,
                order.getUpdatedAt(),
                history
        );

        trackingCacheService.put(order.getTrackingCode(), response);
        return response;
    }
}
