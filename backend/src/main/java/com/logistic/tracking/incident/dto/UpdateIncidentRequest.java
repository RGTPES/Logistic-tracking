package com.logistic.tracking.incident.dto;

import com.logistic.tracking.incident.IncidentStatus;
import jakarta.validation.constraints.NotNull;

public record UpdateIncidentRequest(
        @NotNull(message = "Vui lòng chọn trạng thái xử lý sự cố")
        IncidentStatus status,

        String resolutionNote
) {
}
