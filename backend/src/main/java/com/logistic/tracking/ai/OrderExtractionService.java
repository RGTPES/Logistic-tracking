package com.logistic.tracking.ai;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.logistic.tracking.ai.dto.ExtractOrderRequest;
import com.logistic.tracking.ai.dto.ExtractedOrderResponse;
import com.logistic.tracking.auth.AuthenticatedUser;
import com.logistic.tracking.common.exception.AppException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

@Service
public class OrderExtractionService {

    private static final String CACHE_KEY_PREFIX = "ai:extract:v2:";
    private static final int MAX_PARSE_ATTEMPTS = 2;

    private static final String SYSTEM_PROMPT = """
            Bạn là trợ lý điều phối logistics tại Việt Nam. Hãy trích xuất thông tin tạo vận đơn từ tin nhắn tiếng Việt tự do (có thể viết tắt hoặc không dấu) và trả về đúng 1 JSON object theo schema.
            QUY TẮC KHÔI PHỤC DẤU BẮT BUỘC (chỉ áp dụng cho từ ĐÃ CÓ TRONG TIN NHẮN, không bịa thêm chi tiết mới):
            1. BẮT BUỘC khôi phục đầy đủ dấu tiếng Việt tự nhiên và viết hoa chuẩn cho MỌI từ tiếng Việt không dấu hoặc viết tắt trong tin nhắn:
               - Xưng hô + tên: "a nam" -> "Anh Nam", "c lan" -> "Chị Lan", "e huy" -> "Em Huy".
               - Hàng hóa: "2 ao so mi" -> "2 áo sơ mi", "1 doi giay the thao" -> "1 đôi giày thể thao", "3 hop sua" -> "3 hộp sữa".
               - Địa chỉ: "12 tran hung dao" -> "12 Trần Hưng Đạo", "q5" -> "Quận 5", "hcm" -> "TP. Hồ Chí Minh".
               - Ghi chú: "giao sau 5h chieu" -> "Giao sau 5h chiều".
            2. Giữ nguyên mã SKU, mã đơn hoặc thuật ngữ tiếng Anh/tên riêng nước ngoài nếu không phải tiếng Việt.
            3. TUYỆT ĐỐI KHÔNG suy diễn hay bịa thêm thông tin không được nhắc đến (không tự thêm size, màu sắc, thương hiệu, số nhà, SĐT hay giờ giao hàng).
            Quy tắc từng trường:
            - receiverName: tên người nhận đã khôi phục dấu tự nhiên, không có thì null.
            - receiverPhone: số điện thoại Việt Nam (đổi +84 ở đầu thành 0 nếu có, bỏ khoảng trắng/dấu chấm; không có thì null).
            - receiverAddress: số nhà, tên đường/hẻm (ví dụ "12 Trần Hưng Đạo"). Không gộp phường/quận/thành phố vào đây.
            - ward: Phường/Xã (ví dụ P.Bến Thành -> "Phường Bến Thành", không có thì null).
            - district: Quận/Huyện/TP thuộc tỉnh (ví dụ Q1 -> "Quận 1", Q5 -> "Quận 5", thủ đức -> "TP. Thủ Đức", không có thì null).
            - city: Tỉnh/Thành phố (ví dụ HCM/SG -> "TP. Hồ Chí Minh", HN -> "Hà Nội", không có thì null).
            - itemDescription: tên hàng hóa/số lượng đã nêu (đã khôi phục dấu tiếng Việt tự nhiên, không tự thêm chi tiết ngoài tin nhắn), không có thì null.
            - codAmount: số tiền thu hộ tính bằng VNĐ dạng số nguyên/thập phân (ví dụ 500k -> 500000, 1.2tr -> 1200000, "ko thu hộ"/"đã ck" -> 0; không nhắc đến -> null).
            - deliveryNote: ghi chú giao hàng đã khôi phục dấu tự nhiên (ví dụ "Giao sau 18h", "Gọi trước khi giao"), không có thì null.
            - missingFields: liệt kê các trường còn thiếu trong tập ["receiverName", "receiverPhone", "receiverAddress", "ward", "district", "city"].
            - confidence: HIGH nếu đủ tên, SĐT, địa chỉ và quận/TP; MEDIUM nếu có ít nhất 2 thông tin cốt lõi; LOW nếu thiếu nhiều hoặc tin nhắn rác/không liên quan đơn hàng (trả toàn bộ trường null và confidence = LOW).
            """;

    private static final Map<String, Object> RESPONSE_SCHEMA = buildResponseSchema();

    private final GeminiClientService geminiClientService;
    private final AiRedisService aiRedisService;
    private final ObjectMapper objectMapper;

    public OrderExtractionService(
            GeminiClientService geminiClientService,
            AiRedisService aiRedisService,
            ObjectMapper objectMapper
    ) {
        this.geminiClientService = geminiClientService;
        this.aiRedisService = aiRedisService;
        this.objectMapper = objectMapper;
    }

    public ExtractedOrderResponse extractOrder(ExtractOrderRequest request, AuthenticatedUser principal) {
        aiRedisService.checkRateLimit(principal.userId());

        String normalizedInput = request.rawMessage().trim();
        String cacheKey = CACHE_KEY_PREFIX + aiRedisService.sha256Hex(normalizedInput);

        Optional<ExtractedOrderResponse> cached = aiRedisService.getCached(cacheKey, ExtractedOrderResponse.class);
        if (cached.isPresent()) {
            return cached.get();
        }

        String userPrompt = "Tin nhắn khách gửi:\n\"\"\"\n" + normalizedInput + "\n\"\"\"";

        ExtractedOrderResponse parsed = null;
        for (int attempt = 0; attempt < MAX_PARSE_ATTEMPTS; attempt++) {
            String rawJson = geminiClientService.generateStructuredJson(SYSTEM_PROMPT, userPrompt, RESPONSE_SCHEMA);
            try {
                ExtractedOrderResponse candidate = objectMapper.readValue(rawJson, ExtractedOrderResponse.class);
                if (candidate != null) {
                    parsed = normalizeResponse(candidate);
                    break;
                }
            } catch (JsonProcessingException ignored) {
                // Retry once on malformed JSON output from LLM
            }
        }

        if (parsed == null) {
            throw new AppException(
                    HttpStatus.BAD_GATEWAY,
                    "AI_INVALID_RESPONSE",
                    "AI trả về dữ liệu không đúng định dạng, vui lòng thử lại hoặc nhập thủ công"
            );
        }

        aiRedisService.putCached(cacheKey, parsed);
        return parsed;
    }

    private ExtractedOrderResponse normalizeResponse(ExtractedOrderResponse raw) {
        String receiverName = trimToNull(raw.receiverName());
        String receiverPhone = trimToNull(raw.receiverPhone());
        String receiverAddress = trimToNull(raw.receiverAddress());
        String ward = trimToNull(raw.ward());
        String district = trimToNull(raw.district());
        String city = trimToNull(raw.city());
        String itemDescription = trimToNull(raw.itemDescription());
        String deliveryNote = trimToNull(raw.deliveryNote());

        BigDecimal codAmount = raw.codAmount();
        if (codAmount != null && codAmount.compareTo(BigDecimal.ZERO) < 0) {
            codAmount = null;
        }

        AiConfidence confidence = raw.confidence() != null ? raw.confidence() : AiConfidence.LOW;

        Set<String> missing = new LinkedHashSet<>();
        if (receiverName == null) {
            missing.add("receiverName");
        }
        if (receiverPhone == null) {
            missing.add("receiverPhone");
        }
        if (receiverAddress == null) {
            missing.add("receiverAddress");
        }
        if (ward == null) {
            missing.add("ward");
        }
        if (district == null) {
            missing.add("district");
        }
        if (city == null) {
            missing.add("city");
        }

        return new ExtractedOrderResponse(
                receiverName,
                receiverPhone,
                receiverAddress,
                ward,
                district,
                city,
                itemDescription,
                codAmount,
                deliveryNote,
                new ArrayList<>(missing),
                confidence
        );
    }

    private static String trimToNull(String value) {
        if (!StringUtils.hasText(value)) {
            return null;
        }
        String trimmed = value.trim();
        return "null".equalsIgnoreCase(trimmed) ? null : trimmed;
    }

    private static Map<String, Object> buildResponseSchema() {
        Map<String, Object> properties = new LinkedHashMap<>();
        properties.put("receiverName", nullableStringSchema());
        properties.put("receiverPhone", nullableStringSchema());
        properties.put("receiverAddress", nullableStringSchema());
        properties.put("ward", nullableStringSchema());
        properties.put("district", nullableStringSchema());
        properties.put("city", nullableStringSchema());
        properties.put("itemDescription", nullableStringSchema());
        properties.put("codAmount", Map.of("type", "NUMBER", "nullable", true));
        properties.put("deliveryNote", nullableStringSchema());
        properties.put("missingFields", Map.of("type", "ARRAY", "items", Map.of("type", "STRING")));
        properties.put("confidence", Map.of("type", "STRING", "enum", List.of("HIGH", "MEDIUM", "LOW")));

        return Map.of(
                "type", "OBJECT",
                "properties", properties,
                "required", List.of("missingFields", "confidence")
        );
    }

    private static Map<String, Object> nullableStringSchema() {
        return Map.of("type", "STRING", "nullable", true);
    }
}
