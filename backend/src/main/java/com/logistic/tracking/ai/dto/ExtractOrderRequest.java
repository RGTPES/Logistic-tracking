package com.logistic.tracking.ai.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ExtractOrderRequest(
        @NotBlank(message = "Vui lòng dán nội dung tin nhắn cần trích xuất")
        @Size(max = 2000, message = "Nội dung tin nhắn tối đa 2000 ký tự")
        String rawMessage
) {
}
