package com.logistic.tracking.ai;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.logistic.tracking.common.exception.AppException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Calls Google Gemini REST API (generateContent) enforcing JSON response schema.
 */
@Service
public class GeminiClientService {

    private static final Logger log = LoggerFactory.getLogger(GeminiClientService.class);

    private final RestClient restClient;
    private final ObjectMapper objectMapper;
    private final String apiKey;
    private final String model;

    @Autowired
    public GeminiClientService(
            RestClient.Builder restClientBuilder,
            ObjectMapper objectMapper,
            @Value("${app.gemini.api-key:}") String apiKey,
            @Value("${app.gemini.model:gemini-3.5-flash-lite}") String model,
            @Value("${app.gemini.base-url:https://generativelanguage.googleapis.com}") String baseUrl,
            @Value("${app.gemini.timeout-ms:20000}") long timeoutMs
    ) {
        SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
        requestFactory.setConnectTimeout(Duration.ofSeconds(5));
        requestFactory.setReadTimeout(Duration.ofMillis(Math.max(timeoutMs, 1000L)));

        this.restClient = restClientBuilder
                .baseUrl(baseUrl)
                .requestFactory(requestFactory)
                .build();
        this.objectMapper = objectMapper;
        this.apiKey = apiKey;
        this.model = model;
    }

    GeminiClientService(RestClient restClient, ObjectMapper objectMapper, String apiKey, String model) {
        this.restClient = restClient;
        this.objectMapper = objectMapper;
        this.apiKey = apiKey;
        this.model = model;
    }

    public String generateStructuredJson(
            String systemPrompt,
            String userPrompt,
            Map<String, Object> responseSchema
    ) {
        if (!StringUtils.hasText(apiKey)) {
            throw new AppException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "AI_NOT_CONFIGURED",
                    "Chưa cấu hình GEMINI_API_KEY trên máy chủ. Bạn vẫn có thể nhập đơn thủ công bình thường."
            );
        }

        Map<String, Object> generationConfig = new LinkedHashMap<>();
        generationConfig.put("temperature", 0.1);
        generationConfig.put("responseMimeType", "application/json");
        if (responseSchema != null && !responseSchema.isEmpty()) {
            generationConfig.put("responseSchema", responseSchema);
        }

        Map<String, Object> requestBody = Map.of(
                "system_instruction", Map.of("parts", List.of(Map.of("text", systemPrompt))),
                "contents", List.of(Map.of("role", "user", "parts", List.of(Map.of("text", userPrompt)))),
                "generationConfig", generationConfig
        );

        try {
            String rawResponse = restClient.post()
                    .uri("/v1beta/models/{model}:generateContent", model)
                    .contentType(MediaType.APPLICATION_JSON)
                    .header("x-goog-api-key", apiKey.trim())
                    .body(requestBody)
                    .retrieve()
                    .body(String.class);

            if (!StringUtils.hasText(rawResponse)) {
                throw new AppException(
                        HttpStatus.BAD_GATEWAY,
                        "AI_INVALID_RESPONSE",
                        "Gemini AI không trả về dữ liệu, vui lòng thử lại hoặc nhập thủ công"
                );
            }

            JsonNode root = objectMapper.readTree(rawResponse);
            JsonNode textNode = root.path("candidates").path(0)
                    .path("content").path("parts").path(0).path("text");

            if (textNode.isMissingNode() || !StringUtils.hasText(textNode.asText())) {
                throw new AppException(
                        HttpStatus.BAD_GATEWAY,
                        "AI_INVALID_RESPONSE",
                        "Gemini AI trả về cấu trúc rỗng, vui lòng thử lại hoặc nhập thủ công"
                );
            }

            return stripMarkdownFences(textNode.asText());
        } catch (AppException ex) {
            throw ex;
        } catch (RestClientResponseException ex) {
            log.warn("Gemini API error for model {} (HTTP {}): {}", model, ex.getStatusCode().value(), ex.getResponseBodyAsString());
            throw new AppException(
                    HttpStatus.BAD_GATEWAY,
                    "AI_SERVICE_UNAVAILABLE",
                    "Không kết nối được tới dịch vụ Gemini AI hoặc yêu cầu quá thời gian. Vui lòng thử lại hoặc nhập đơn thủ công."
            );
        } catch (RestClientException | JsonProcessingException ex) {
            log.warn("Gemini API client/parsing error for model {}: {}", model, ex.getMessage());
            throw new AppException(
                    HttpStatus.BAD_GATEWAY,
                    "AI_SERVICE_UNAVAILABLE",
                    "Không kết nối được tới dịch vụ Gemini AI hoặc yêu cầu quá thời gian. Vui lòng thử lại hoặc nhập đơn thủ công."
            );
        }
    }

    static String stripMarkdownFences(String rawText) {
        String trimmed = rawText.trim();
        if (trimmed.startsWith("```")) {
            int firstNewline = trimmed.indexOf('\n');
            if (firstNewline >= 0) {
                trimmed = trimmed.substring(firstNewline + 1);
            }
            if (trimmed.endsWith("```")) {
                trimmed = trimmed.substring(0, trimmed.length() - 3);
            }
        }
        return trimmed.trim();
    }
}
