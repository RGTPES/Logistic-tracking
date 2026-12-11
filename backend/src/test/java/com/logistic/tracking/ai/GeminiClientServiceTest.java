package com.logistic.tracking.ai;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.json.JsonMapper;
import com.logistic.tracking.common.exception.AppException;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class GeminiClientServiceTest {

    private final ObjectMapper objectMapper = JsonMapper.builder().findAndAddModules().build();

    @Test
    void generateStructuredJson_throws503WhenApiKeyIsBlank() {
        GeminiClientService service = new GeminiClientService(
                RestClient.builder().build(),
                objectMapper,
                "   ",
                "gemini-2.5-flash"
        );

        AppException ex = assertThrows(AppException.class,
                () -> service.generateStructuredJson("sys", "user", Map.of()));

        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, ex.getStatus());
        assertEquals("AI_NOT_CONFIGURED", ex.getErrorCode());
    }

    @Test
    void generateStructuredJson_parsesGeminiCandidateAndStripsMarkdownFences() {
        RestClient.Builder builder = RestClient.builder()
                .baseUrl("https://generativelanguage.googleapis.com");
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        GeminiClientService service = new GeminiClientService(
                builder.build(),
                objectMapper,
                "test-api-key",
                "gemini-2.5-flash"
        );

        String responseBody = """
                {
                  "candidates": [
                    {
                      "content": {
                        "parts": [
                          {
                            "text": "```json\\n{\\"receiverName\\": \\"Anh Nam\\", \\"confidence\\": \\"HIGH\\"}\\n```"
                          }
                        ]
                      }
                    }
                  ]
                }
                """;

        server.expect(requestTo("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header("x-goog-api-key", "test-api-key"))
                .andRespond(withSuccess(responseBody, MediaType.APPLICATION_JSON));

        String json = service.generateStructuredJson("system", "user", Map.of("type", "OBJECT"));

        assertEquals("{\"receiverName\": \"Anh Nam\", \"confidence\": \"HIGH\"}", json);
        server.verify();
    }

    @Test
    void generateStructuredJson_throws502OnRemoteServerError() {
        RestClient.Builder builder = RestClient.builder()
                .baseUrl("https://generativelanguage.googleapis.com");
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        GeminiClientService service = new GeminiClientService(
                builder.build(),
                objectMapper,
                "test-api-key",
                "gemini-2.5-flash"
        );

        server.expect(requestTo("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent"))
                .andRespond(withServerError());

        AppException ex = assertThrows(AppException.class,
                () -> service.generateStructuredJson("system", "user", Map.of()));

        assertEquals(HttpStatus.BAD_GATEWAY, ex.getStatus());
        assertEquals("AI_SERVICE_UNAVAILABLE", ex.getErrorCode());
        server.verify();
    }
}
