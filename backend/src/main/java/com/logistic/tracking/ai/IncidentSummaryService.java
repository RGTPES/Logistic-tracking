package com.logistic.tracking.ai;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.logistic.tracking.ai.dto.IncidentCauseGroup;
import com.logistic.tracking.ai.dto.IncidentCriticalCase;
import com.logistic.tracking.ai.dto.IncidentSummaryPayload;
import com.logistic.tracking.ai.dto.IncidentSummaryResponse;
import com.logistic.tracking.ai.dto.SummarizeIncidentsRequest;
import com.logistic.tracking.auth.AuthenticatedUser;
import com.logistic.tracking.common.exception.AppException;
import com.logistic.tracking.incident.Incident;
import com.logistic.tracking.incident.IncidentRepository;
import com.logistic.tracking.shipper.Shipper;
import com.logistic.tracking.user.User;
import com.logistic.tracking.user.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.time.Instant;
import java.time.ZoneId;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class IncidentSummaryService {

    private static final String CACHE_KEY_PREFIX = "ai:summary:";
    private static final ZoneId VIETNAM_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final int MAX_PARSE_ATTEMPTS = 2;

    private static final String SYSTEM_PROMPT = """
            Bạn là chuyên gia phân tích vận hành giao nhận tại Việt Nam. Hãy tổng hợp danh sách sự cố giao hàng được cung cấp thành báo cáo JSON ngắn gọn, thực tế cho điều phối viên.
            Quy tắc bắt buộc:
            - overview: tóm tắt tổng quan tình hình (bằng tiếng Việt, nêu rõ số ca và xu hướng chính).
            - totalIncidents: phải khớp đúng tổng số sự cố đầu vào.
            - topCauses: nhóm các nguyên nhân chính (category, count, summary ngắn gọn).
            - criticalCases: chỉ liệt kê các ca nghiêm trọng (HIGH hoặc OPEN) CÓ THẬT trong danh sách đầu vào, dùng đúng trackingCode đầu vào. Tuyệt đối KHÔNG bịa thêm mã vận đơn.
            - recommendedActions: 2 đến 4 hành động cụ thể để điều phối viên xử lý ngay.
            """;

    private static final Map<String, Object> RESPONSE_SCHEMA = buildResponseSchema();

    private final IncidentRepository incidentRepository;
    private final AiIncidentSummaryRepository summaryRepository;
    private final UserRepository userRepository;
    private final GeminiClientService geminiClientService;
    private final AiRedisService aiRedisService;
    private final ObjectMapper objectMapper;

    public IncidentSummaryService(
            IncidentRepository incidentRepository,
            AiIncidentSummaryRepository summaryRepository,
            UserRepository userRepository,
            GeminiClientService geminiClientService,
            AiRedisService aiRedisService,
            ObjectMapper objectMapper
    ) {
        this.incidentRepository = incidentRepository;
        this.summaryRepository = summaryRepository;
        this.userRepository = userRepository;
        this.geminiClientService = geminiClientService;
        this.aiRedisService = aiRedisService;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public IncidentSummaryResponse summarizeIncidents(
            SummarizeIncidentsRequest rawRequest,
            AuthenticatedUser principal
    ) {
        SummarizeIncidentsRequest request = rawRequest != null
                ? rawRequest
                : new SummarizeIncidentsRequest(null, null, null, null, null, null, null, null);

        if (request.fromDate() != null && request.toDate() != null
                && request.fromDate().isAfter(request.toDate())) {
            throw new AppException(
                    HttpStatus.BAD_REQUEST,
                    "INVALID_DATE_RANGE",
                    "Ngày bắt đầu không được lớn hơn ngày kết thúc"
            );
        }

        Instant fromInstant = request.fromDate() != null
                ? request.fromDate().atStartOfDay(VIETNAM_ZONE).toInstant()
                : null;
        Instant toInstant = request.toDate() != null
                ? request.toDate().plusDays(1).atStartOfDay(VIETNAM_ZONE).toInstant()
                : null;

        AiSummaryScopeType dbScopeType = resolveScopeType(request);
        List<Incident> incidents = incidentRepository.findForAiSummary(
                request.orderId(),
                request.shipperId(),
                fromInstant,
                toInstant,
                request.status(),
                request.severity(),
                request.incidentType()
        );

        String scopeLabel = resolveScopeLabel(request, dbScopeType, incidents);

        if (incidents.isEmpty()) {
            return new IncidentSummaryResponse(
                    UUID.randomUUID(),
                    dbScopeType == AiSummaryScopeType.ORDER ? "ORDER" : "FILTER",
                    scopeLabel,
                    "Không có sự cố nào trong phạm vi đã chọn.",
                    0,
                    List.of(),
                    List.of(),
                    List.of("Tiếp tục theo dõi tiến độ giao hàng định kỳ."),
                    Instant.now()
            );
        }

        aiRedisService.checkRateLimit(principal.userId());

        String cacheKey = CACHE_KEY_PREFIX + aiRedisService.sha256Hex(buildFingerprint(dbScopeType, request, scopeLabel, incidents));
        Optional<IncidentSummaryResponse> cached = aiRedisService.getCached(cacheKey, IncidentSummaryResponse.class);
        if (cached.isPresent()) {
            return cached.get();
        }

        String userPrompt = buildUserPrompt(scopeLabel, incidents);
        IncidentSummaryPayload parsedPayload = null;
        for (int attempt = 0; attempt < MAX_PARSE_ATTEMPTS; attempt++) {
            String rawJson = geminiClientService.generateStructuredJson(SYSTEM_PROMPT, userPrompt, RESPONSE_SCHEMA);
            try {
                IncidentSummaryPayload candidate = objectMapper.readValue(rawJson, IncidentSummaryPayload.class);
                if (candidate != null) {
                    parsedPayload = groundPayload(candidate, scopeLabel, incidents);
                    break;
                }
            } catch (JsonProcessingException ignored) {
                // Retry once on malformed JSON
            }
        }

        if (parsedPayload == null) {
            throw new AppException(
                    HttpStatus.BAD_GATEWAY,
                    "AI_INVALID_RESPONSE",
                    "AI trả về báo cáo tóm tắt không đúng định dạng, vui lòng thử lại sau"
            );
        }

        User actor = userRepository.findById(principal.userId())
                .orElseThrow(() -> new AppException(
                        HttpStatus.UNAUTHORIZED,
                        "USER_NOT_FOUND",
                        "Không tìm thấy tài khoản người dùng đang thao tác"
                ));

        AiIncidentSummary entity = new AiIncidentSummary();
        entity.setScopeType(dbScopeType);
        entity.setScopeParams(buildScopeParams(request, scopeLabel));
        entity.setResultJson(parsedPayload);
        entity.setCreatedBy(actor);

        AiIncidentSummary saved = summaryRepository.save(entity);
        IncidentSummaryResponse response = IncidentSummaryResponse.from(saved);
        aiRedisService.putCached(cacheKey, response);
        return response;
    }

    @Transactional(readOnly = true)
    public List<IncidentSummaryResponse> listRecentSummaries() {
        return summaryRepository.findTop20ByOrderByCreatedAtDesc()
                .stream()
                .map(IncidentSummaryResponse::from)
                .toList();
    }

    private AiSummaryScopeType resolveScopeType(SummarizeIncidentsRequest request) {
        if (request.orderId() != null) {
            return AiSummaryScopeType.ORDER;
        }
        if (request.shipperId() != null) {
            return AiSummaryScopeType.SHIPPER;
        }
        return AiSummaryScopeType.DATE_RANGE;
    }

    private String resolveScopeLabel(
            SummarizeIncidentsRequest request,
            AiSummaryScopeType scopeType,
            List<Incident> incidents
    ) {
        if (StringUtils.hasText(request.scopeLabel())) {
            return request.scopeLabel().trim();
        }
        if (scopeType == AiSummaryScopeType.ORDER) {
            return !incidents.isEmpty()
                    ? "Đơn " + incidents.get(0).getOrder().getTrackingCode()
                    : "Theo mã vận đơn";
        }
        if (scopeType == AiSummaryScopeType.SHIPPER) {
            if (!incidents.isEmpty()) {
                Shipper shipper = incidents.get(0).getOrder().getShipper();
                if (shipper != null && shipper.getUser() != null) {
                    return "Shipper " + shipper.getUser().getFullName();
                }
            }
            return "Theo tài xế giao hàng";
        }
        if (request.fromDate() != null || request.toDate() != null) {
            String from = request.fromDate() != null ? request.fromDate().toString() : "...";
            String to = request.toDate() != null ? request.toDate().toString() : "...";
            return "Từ " + from + " đến " + to;
        }
        return "Tất cả sự cố hiện tại";
    }

    private String buildFingerprint(
            AiSummaryScopeType scopeType,
            SummarizeIncidentsRequest request,
            String scopeLabel,
            List<Incident> incidents
    ) {
        StringBuilder sb = new StringBuilder();
        sb.append(scopeType).append('|')
                .append(scopeLabel).append('|')
                .append(request.orderId()).append('|')
                .append(request.shipperId()).append('|')
                .append(request.fromDate()).append('|')
                .append(request.toDate()).append('|')
                .append(request.status()).append('|')
                .append(request.severity()).append('|')
                .append(request.incidentType());

        for (Incident inc : incidents) {
            sb.append('\n')
                    .append(inc.getId()).append('|')
                    .append(inc.getStatus()).append('|')
                    .append(inc.getSeverity()).append('|')
                    .append(inc.getIncidentType()).append('|')
                    .append(inc.getDescription());
        }
        return sb.toString();
    }

    private String buildUserPrompt(String scopeLabel, List<Incident> incidents) {
        StringBuilder sb = new StringBuilder();
        sb.append("Phạm vi: ").append(scopeLabel).append('\n');
        sb.append("Tổng số sự cố thực tế: ").append(incidents.size()).append('\n');
        sb.append("Danh sách sự cố chi tiết:\n");
        for (int i = 0; i < incidents.size(); i++) {
            Incident inc = incidents.get(i);
            Shipper shipper = inc.getOrder().getShipper();
            String shipperName = shipper != null && shipper.getUser() != null
                    ? shipper.getUser().getFullName()
                    : "Chưa phân công";
            sb.append(i + 1)
                    .append(". [").append(inc.getOrder().getTrackingCode()).append("] ")
                    .append("Loại=").append(inc.getIncidentType())
                    .append(", Mức độ=").append(inc.getSeverity())
                    .append(", Trạng thái=").append(inc.getStatus())
                    .append(", Shipper=").append(shipperName)
                    .append(", Mô tả=\"").append(inc.getDescription()).append("\"\n");
        }
        return sb.toString();
    }

    private IncidentSummaryPayload groundPayload(
            IncidentSummaryPayload raw,
            String scopeLabel,
            List<Incident> incidents
    ) {
        Map<String, String> validTrackingCodes = incidents.stream()
                .collect(Collectors.toMap(
                        inc -> inc.getOrder().getTrackingCode().trim().toUpperCase(Locale.ROOT),
                        inc -> inc.getOrder().getTrackingCode(),
                        (first, second) -> first
                ));

        List<IncidentCauseGroup> safeCauses = raw.topCauses() == null ? List.of() : raw.topCauses().stream()
                .filter(c -> c != null && StringUtils.hasText(c.category()) && StringUtils.hasText(c.summary()))
                .map(c -> new IncidentCauseGroup(
                        c.category().trim(),
                        Math.max(c.count(), 1),
                        c.summary().trim()
                ))
                .toList();

        List<IncidentCriticalCase> safeCriticalCases = raw.criticalCases() == null ? List.of()
                : raw.criticalCases().stream()
                .filter(c -> c != null && StringUtils.hasText(c.trackingCode()) && StringUtils.hasText(c.reason()))
                .filter(c -> validTrackingCodes.containsKey(c.trackingCode().trim().toUpperCase(Locale.ROOT)))
                .map(c -> new IncidentCriticalCase(
                        validTrackingCodes.get(c.trackingCode().trim().toUpperCase(Locale.ROOT)),
                        c.reason().trim()
                ))
                .toList();

        List<String> safeActions = raw.recommendedActions() == null ? List.of()
                : raw.recommendedActions().stream()
                .filter(StringUtils::hasText)
                .map(String::trim)
                .toList();

        if (safeActions.isEmpty()) {
            safeActions = List.of("Rà soát các sự cố đang mở và cập nhật hướng xử lý cho tài xế.");
        }

        String safeOverview = StringUtils.hasText(raw.overview())
                ? raw.overview().trim()
                : "Tổng hợp " + incidents.size() + " sự cố trong phạm vi \"" + scopeLabel + "\".";

        return new IncidentSummaryPayload(
                scopeLabel,
                safeOverview,
                incidents.size(),
                safeCauses,
                safeCriticalCases,
                safeActions
        );
    }

    private Map<String, Object> buildScopeParams(SummarizeIncidentsRequest request, String scopeLabel) {
        Map<String, Object> params = new LinkedHashMap<>();
        params.put("scopeLabel", scopeLabel);
        if (request.orderId() != null) {
            params.put("orderId", request.orderId().toString());
        }
        if (request.shipperId() != null) {
            params.put("shipperId", request.shipperId().toString());
        }
        if (request.fromDate() != null) {
            params.put("fromDate", request.fromDate().toString());
        }
        if (request.toDate() != null) {
            params.put("toDate", request.toDate().toString());
        }
        if (request.status() != null) {
            params.put("status", request.status().name());
        }
        if (request.severity() != null) {
            params.put("severity", request.severity().name());
        }
        if (request.incidentType() != null) {
            params.put("incidentType", request.incidentType().name());
        }
        return params;
    }

    private static Map<String, Object> buildResponseSchema() {
        Map<String, Object> causeItemSchema = Map.of(
                "type", "OBJECT",
                "properties", Map.of(
                        "category", Map.of("type", "STRING"),
                        "count", Map.of("type", "INTEGER"),
                        "summary", Map.of("type", "STRING")
                ),
                "required", List.of("category", "count", "summary")
        );

        Map<String, Object> criticalItemSchema = Map.of(
                "type", "OBJECT",
                "properties", Map.of(
                        "trackingCode", Map.of("type", "STRING"),
                        "reason", Map.of("type", "STRING")
                ),
                "required", List.of("trackingCode", "reason")
        );

        Map<String, Object> properties = new LinkedHashMap<>();
        properties.put("overview", Map.of("type", "STRING"));
        properties.put("totalIncidents", Map.of("type", "INTEGER"));
        properties.put("topCauses", Map.of("type", "ARRAY", "items", causeItemSchema));
        properties.put("criticalCases", Map.of("type", "ARRAY", "items", criticalItemSchema));
        properties.put("recommendedActions", Map.of("type", "ARRAY", "items", Map.of("type", "STRING")));

        return Map.of(
                "type", "OBJECT",
                "properties", properties,
                "required", List.of("overview", "totalIncidents", "topCauses", "criticalCases", "recommendedActions")
        );
    }
}
