package com.logistic.tracking.incident.dto;

import com.logistic.tracking.incident.IncidentSeverity;
import com.logistic.tracking.incident.IncidentType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record CreateIncidentRequest(
        @NotNull(message = "Vui lòng chọn loại sự cố")
        IncidentType incidentType,

        IncidentSeverity severity,

        @NotBlank(message = "Vui lòng nhập mô tả chi tiết sự cố")
        String description,

        Boolean markOrderFailed
) {
}
