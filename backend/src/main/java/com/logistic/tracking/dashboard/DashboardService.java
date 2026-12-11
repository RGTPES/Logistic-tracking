package com.logistic.tracking.dashboard;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.logistic.tracking.dashboard.dto.DashboardOpenIncident;
import com.logistic.tracking.dashboard.dto.DashboardSparklineMetric;
import com.logistic.tracking.dashboard.dto.DashboardStatusItem;
import com.logistic.tracking.dashboard.dto.DashboardSummaryResponse;
import com.logistic.tracking.dashboard.dto.DashboardTimelineEvent;
import com.logistic.tracking.dashboard.dto.DashboardTrendSlide;
import com.logistic.tracking.incident.Incident;
import com.logistic.tracking.incident.IncidentRepository;
import com.logistic.tracking.incident.IncidentSeverity;
import com.logistic.tracking.incident.IncidentStatus;
import com.logistic.tracking.incident.IncidentType;
import com.logistic.tracking.order.Order;
import com.logistic.tracking.order.OrderRepository;
import com.logistic.tracking.order.OrderStatus;
import com.logistic.tracking.order.OrderStatusHistory;
import com.logistic.tracking.order.OrderStatusHistoryRepository;
import com.logistic.tracking.shipper.Shipper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.UUID;

@Service
public class DashboardService {

    private static final Logger log = LoggerFactory.getLogger(DashboardService.class);
    private static final String CACHE_KEY_PREFIX = "dashboard:summary:";
    private static final ZoneId VIETNAM_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final DateTimeFormatter TIME_FORMATTER = DateTimeFormatter.ofPattern("HH:mm").withZone(VIETNAM_ZONE);
    private static final DateTimeFormatter DATE_TIME_FORMATTER = DateTimeFormatter.ofPattern("dd/MM HH:mm").withZone(VIETNAM_ZONE);
    private static final int SPARKLINE_BUCKETS = 6;

    private final OrderRepository orderRepository;
    private final OrderStatusHistoryRepository historyRepository;
    private final IncidentRepository incidentRepository;
    private final StringRedisTemplate redisTemplate;
    private final ObjectMapper objectMapper;
    private final long cacheTtlSeconds;

    public DashboardService(
            OrderRepository orderRepository,
            OrderStatusHistoryRepository historyRepository,
            IncidentRepository incidentRepository,
            StringRedisTemplate redisTemplate,
            ObjectMapper objectMapper,
            @Value("${app.dashboard.cache-ttl-seconds:30}") long cacheTtlSeconds
    ) {
        this.orderRepository = orderRepository;
        this.historyRepository = historyRepository;
        this.incidentRepository = incidentRepository;
        this.redisTemplate = redisTemplate;
        this.objectMapper = objectMapper;
        this.cacheTtlSeconds = Math.max(cacheTtlSeconds, 1L);
    }

    @Transactional(readOnly = true)
    public DashboardSummaryResponse getSummary(DashboardPeriod requestedPeriod) {
        DashboardPeriod period = requestedPeriod != null ? requestedPeriod : DashboardPeriod.TODAY;
        String cacheKey = CACHE_KEY_PREFIX + period.name();

        DashboardSummaryResponse cached = readFromCache(cacheKey);
        if (cached != null) {
            return cached;
        }

        Instant now = Instant.now();
        Instant since = resolveSinceInstant(period, now);

        List<Order> orders = orderRepository.findSince(since);
        List<Incident> periodIncidents = incidentRepository.findForAiSummary(null, null, since, null, null, null, null);
        List<Incident> recentIncidents = incidentRepository.findRecentIncidents(PageRequest.of(0, 5));
        List<OrderStatusHistory> recentHistory = historyRepository.findRecentHistory(PageRequest.of(0, 6));

        DashboardSummaryResponse computed = buildSummaryResponse(
                period, since, now, orders, periodIncidents, recentIncidents, recentHistory
        );
        writeToCache(cacheKey, computed);
        return computed;
    }

    private DashboardSummaryResponse buildSummaryResponse(
            DashboardPeriod period,
            Instant since,
            Instant now,
            List<Order> orders,
            List<Incident> periodIncidents,
            List<Incident> recentIncidents,
            List<OrderStatusHistory> recentHistory
    ) {
        long totalOrders = orders.size();
        long inTransitOrders = 0;
        long deliveredOrders = 0;
        long failedOrders = 0;
        long pendingOrAssignedOrders = 0;
        long completedOrTerminalOrders = 0;
        long aiExtractedCount = 0;
        BigDecimal totalCodAmount = BigDecimal.ZERO;

        for (Order order : orders) {
            OrderStatus st = order.getStatus();
            if (st == OrderStatus.PICKED_UP || st == OrderStatus.IN_TRANSIT) {
                inTransitOrders++;
            } else if (st == OrderStatus.DELIVERED) {
                deliveredOrders++;
                completedOrTerminalOrders++;
            } else if (st == OrderStatus.FAILED) {
                failedOrders++;
                completedOrTerminalOrders++;
            } else if (st == OrderStatus.RETURNED || st == OrderStatus.CANCELLED) {
                failedOrders++;
                completedOrTerminalOrders++;
            } else {
                pendingOrAssignedOrders++;
            }

            if (st != OrderStatus.CANCELLED && order.getCodAmount() != null) {
                totalCodAmount = totalCodAmount.add(order.getCodAmount());
            }
            if (StringUtils.hasText(order.getRawMessage())) {
                aiExtractedCount++;
            }
        }

        long activeShipperCount = orders.stream()
                .filter(o -> o.getStatus() == OrderStatus.PICKED_UP || o.getStatus() == OrderStatus.IN_TRANSIT)
                .map(Order::getShipper)
                .filter(Objects::nonNull)
                .map(Shipper::getId)
                .distinct()
                .count();

        long openIncidents = 0;
        long highSeverityIncidents = 0;
        long resolvedMinutesSum = 0;
        long resolvedCount = 0;

        for (Incident inc : periodIncidents) {
            if (inc.getStatus() != IncidentStatus.RESOLVED) {
                openIncidents++;
                if (inc.getSeverity() == IncidentSeverity.HIGH) {
                    highSeverityIncidents++;
                }
            } else if (inc.getCreatedAt() != null && inc.getResolvedAt() != null
                    && !inc.getResolvedAt().isBefore(inc.getCreatedAt())) {
                resolvedMinutesSum += Duration.between(inc.getCreatedAt(), inc.getResolvedAt()).toMinutes();
                resolvedCount++;
            }
        }

        long finishedAttempts = deliveredOrders + failedOrders;
        double successRate = finishedAttempts > 0
                ? round1((double) deliveredOrders * 100.0 / finishedAttempts)
                : (totalOrders > 0 ? round1((double) deliveredOrders * 100.0 / totalOrders) : 0.0);

        int aiExtractedRate = totalOrders > 0
                ? (int) Math.round((double) aiExtractedCount * 100.0 / totalOrders)
                : 0;

        int avgIncidentResolveMinutes = resolvedCount > 0
                ? (int) Math.round((double) resolvedMinutesSum / resolvedCount)
                : 0;

        int completionProgress = totalOrders > 0
                ? (int) Math.round((double) completedOrTerminalOrders * 100.0 / totalOrders)
                : 0;

        String periodLabel = switch (period) {
            case TODAY -> "hôm nay";
            case WEEK -> "7 ngày qua";
            case MONTH -> "30 ngày qua";
        };
        String successRateDelta = finishedAttempts > 0
                ? deliveredOrders + "/" + finishedAttempts + " đơn hoàn tất " + periodLabel
                : "Chưa có đơn hoàn tất " + periodLabel;
        String inTransitDelta = activeShipperCount + " tài xế đang trên tuyến";

        List<DashboardStatusItem> statusDistribution = List.of(
                new DashboardStatusItem("DELIVERED", "Giao thành công", deliveredOrders, "#3AC47D"),
                new DashboardStatusItem("IN_TRANSIT", "Đang giao", inTransitOrders, "#3F6AD8"),
                new DashboardStatusItem("PENDING", "Chờ phân công / lấy hàng", pendingOrAssignedOrders, "#F7B924"),
                new DashboardStatusItem("FAILED", "Thất bại / Hoàn / Hủy", failedOrders, "#D92550")
        );

        List<Double> totalPoints = buildSparklinePoints(orders, since, now, o -> true);
        List<Double> deliveredPoints = buildSparklinePoints(orders, since, now, o -> o.getStatus() == OrderStatus.DELIVERED);
        List<Double> failedPoints = buildSparklinePoints(orders, since, now,
                o -> o.getStatus() == OrderStatus.FAILED || o.getStatus() == OrderStatus.RETURNED);
        List<Double> codPoints = buildCodSparklinePoints(orders, since, now);

        List<DashboardTrendSlide> trendSlides = List.of(
                new DashboardTrendSlide(
                        "ontime",
                        "Tỷ lệ giao thành công (" + periodLabel + ")",
                        formatPercent(successRate),
                        deliveredOrders + " đơn",
                        "#3AC47D",
                        deliveredPoints
                ),
                new DashboardTrendSlide(
                        "ai",
                        "Đơn trích xuất bằng Gemini AI",
                        aiExtractedRate + "%",
                        aiExtractedCount + " đơn",
                        "#3F6AD8",
                        totalPoints
                ),
                new DashboardTrendSlide(
                        "resolve",
                        "Thời gian xử lý sự cố trung bình",
                        avgIncidentResolveMinutes + " phút",
                        resolvedCount + " ca xong",
                        "#F7B924",
                        failedPoints
                )
        );

        List<DashboardSparklineMetric> sparklines = List.of(
                new DashboardSparklineMetric("total", "Tổng đơn " + periodLabel, String.valueOf(totalOrders), "#3AC47D", totalPoints),
                new DashboardSparklineMetric("delivered", "Giao thành công", String.valueOf(deliveredOrders), "#3F6AD8", deliveredPoints),
                new DashboardSparklineMetric("cod", "Tổng thu hộ COD", formatCompactVnd(totalCodAmount), "#F7B924", codPoints),
                new DashboardSparklineMetric("failed", "Thất bại / Hoàn", String.valueOf(failedOrders), "#D92550", failedPoints)
        );

        List<DashboardTimelineEvent> timelineEvents = new ArrayList<>();
        for (int i = 0; i < recentHistory.size(); i++) {
            OrderStatusHistory h = recentHistory.get(i);
            String trackingCode = h.getOrder() != null ? h.getOrder().getTrackingCode() : "LOG";
            String actorName = h.getChangedBy() != null ? h.getChangedBy().getFullName() : "Hệ thống";
            String detail = StringUtils.hasText(h.getNote())
                    ? h.getNote() + " • " + actorName
                    : "Cập nhật bởi " + actorName;
            String timeText = h.getCreatedAt() != null ? TIME_FORMATTER.format(h.getCreatedAt()) : "--:--";
            timelineEvents.add(new DashboardTimelineEvent(
                    h.getId() != null ? h.getId().toString() : UUID.randomUUID().toString(),
                    trackingCode + " → " + statusLabel(h.getToStatus()),
                    detail,
                    timeText,
                    statusColor(h.getToStatus()),
                    i == 0
            ));
        }

        List<DashboardOpenIncident> openIncidentRows = recentIncidents.stream()
                .map(inc -> {
                    Shipper shipper = inc.getOrder().getShipper();
                    String shipperName = shipper != null && shipper.getUser() != null
                            ? shipper.getUser().getFullName()
                            : "Chưa phân công";
                    String createdText = inc.getCreatedAt() != null
                            ? DATE_TIME_FORMATTER.format(inc.getCreatedAt())
                            : "--";
                    return new DashboardOpenIncident(
                            inc.getId() != null ? inc.getId().toString() : UUID.randomUUID().toString(),
                            inc.getOrder().getTrackingCode(),
                            shipperName,
                            incidentTypeLabel(inc.getIncidentType()),
                            inc.getSeverity(),
                            inc.getStatus(),
                            createdText
                    );
                })
                .toList();

        return new DashboardSummaryResponse(
                period,
                totalOrders,
                inTransitOrders,
                deliveredOrders,
                failedOrders,
                openIncidents,
                highSeverityIncidents,
                successRate,
                successRateDelta,
                inTransitDelta,
                totalCodAmount,
                aiExtractedRate,
                avgIncidentResolveMinutes,
                completionProgress,
                statusDistribution,
                trendSlides,
                sparklines,
                timelineEvents,
                openIncidentRows
        );
    }

    private Instant resolveSinceInstant(DashboardPeriod period, Instant now) {
        LocalDate today = LocalDate.now(VIETNAM_ZONE);
        return switch (period) {
            case TODAY -> today.atStartOfDay(VIETNAM_ZONE).toInstant();
            case WEEK -> today.minusDays(6).atStartOfDay(VIETNAM_ZONE).toInstant();
            case MONTH -> today.minusDays(29).atStartOfDay(VIETNAM_ZONE).toInstant();
        };
    }

    private List<Double> buildSparklinePoints(
            List<Order> orders,
            Instant since,
            Instant now,
            java.util.function.Predicate<Order> filter
    ) {
        double[] buckets = new double[SPARKLINE_BUCKETS];
        long spanMillis = Math.max(Duration.between(since, now).toMillis(), 1L);
        for (Order order : orders) {
            if (!filter.test(order) || order.getCreatedAt() == null) {
                continue;
            }
            long offset = Math.max(Duration.between(since, order.getCreatedAt()).toMillis(), 0L);
            int idx = (int) Math.min((offset * SPARKLINE_BUCKETS) / spanMillis, SPARKLINE_BUCKETS - 1);
            buckets[idx] += 1.0;
        }
        List<Double> result = new ArrayList<>(SPARKLINE_BUCKETS);
        for (double bucket : buckets) {
            result.add(bucket);
        }
        return result;
    }

    private List<Double> buildCodSparklinePoints(List<Order> orders, Instant since, Instant now) {
        double[] buckets = new double[SPARKLINE_BUCKETS];
        long spanMillis = Math.max(Duration.between(since, now).toMillis(), 1L);
        for (Order order : orders) {
            if (order.getStatus() == OrderStatus.CANCELLED
                    || order.getCodAmount() == null
                    || order.getCreatedAt() == null) {
                continue;
            }
            long offset = Math.max(Duration.between(since, order.getCreatedAt()).toMillis(), 0L);
            int idx = (int) Math.min((offset * SPARKLINE_BUCKETS) / spanMillis, SPARKLINE_BUCKETS - 1);
            buckets[idx] += order.getCodAmount().doubleValue() / 1_000_000.0;
        }
        List<Double> result = new ArrayList<>(SPARKLINE_BUCKETS);
        for (double bucket : buckets) {
            result.add(round1(bucket));
        }
        return result;
    }

    private DashboardSummaryResponse readFromCache(String cacheKey) {
        try {
            String raw = redisTemplate.opsForValue().get(cacheKey);
            if (!StringUtils.hasText(raw)) {
                return null;
            }
            return objectMapper.readValue(raw, DashboardSummaryResponse.class);
        } catch (JsonProcessingException | RuntimeException ex) {
            log.warn("Không đọc được dashboard cache {} từ Redis, fallback PostgreSQL", cacheKey, ex);
            return null;
        }
    }

    private void writeToCache(String cacheKey, DashboardSummaryResponse summary) {
        try {
            String json = objectMapper.writeValueAsString(summary);
            redisTemplate.opsForValue().set(cacheKey, json, Duration.ofSeconds(cacheTtlSeconds));
        } catch (JsonProcessingException | RuntimeException ex) {
            log.warn("Không ghi được dashboard cache {} vào Redis", cacheKey, ex);
        }
    }

    private static double round1(double value) {
        return Math.round(value * 10.0) / 10.0;
    }

    private static String formatPercent(double value) {
        return String.format(Locale.ROOT, "%.1f%%", value).replace('.', ',');
    }

    private static String formatCompactVnd(BigDecimal amount) {
        if (amount == null) {
            return "0 đ";
        }
        if (amount.compareTo(BigDecimal.valueOf(1_000_000_000L)) >= 0) {
            BigDecimal billions = amount.divide(BigDecimal.valueOf(1_000_000_000L), 1, RoundingMode.HALF_UP);
            return billions.toPlainString().replace('.', ',') + " tỷ đ";
        }
        if (amount.compareTo(BigDecimal.valueOf(1_000_000L)) >= 0) {
            BigDecimal millions = amount.divide(BigDecimal.valueOf(1_000_000L), 1, RoundingMode.HALF_UP);
            return millions.toPlainString().replace('.', ',') + "M đ";
        }
        return String.format(Locale.forLanguageTag("vi-VN"), "%,d đ", amount.longValue());
    }

    private static String statusLabel(OrderStatus status) {
        if (status == null) {
            return "Không xác định";
        }
        return switch (status) {
            case PENDING -> "Chờ phân công";
            case ASSIGNED -> "Đã phân công";
            case PICKED_UP -> "Đã lấy hàng";
            case IN_TRANSIT -> "Đang giao";
            case DELIVERED -> "Giao thành công";
            case FAILED -> "Giao thất bại";
            case RETURNED -> "Hoàn hàng";
            case CANCELLED -> "Đã hủy";
        };
    }

    private static String statusColor(OrderStatus status) {
        if (status == null) {
            return "#3F6AD8";
        }
        return switch (status) {
            case DELIVERED -> "#3AC47D";
            case FAILED, RETURNED, CANCELLED -> "#D92550";
            case PENDING -> "#F7B924";
            case ASSIGNED, PICKED_UP, IN_TRANSIT -> "#3F6AD8";
        };
    }

    private static String incidentTypeLabel(IncidentType type) {
        if (type == null) {
            return "Sự cố khác";
        }
        return switch (type) {
            case WRONG_ADDRESS -> "Sai địa chỉ";
            case CUSTOMER_UNREACHABLE -> "Khách không nghe máy";
            case DAMAGED_GOODS -> "Hư hỏng hàng hóa";
            case VEHICLE_ISSUE -> "Sự cố phương tiện";
            case WEATHER_TRAFFIC -> "Kẹt xe / thời tiết xấu";
            case OTHER -> "Sự cố khác";
        };
    }
}
