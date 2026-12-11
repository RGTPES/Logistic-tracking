package com.logistic.tracking.ai.dto;

import com.logistic.tracking.ai.AiConfidence;

import java.math.BigDecimal;
import java.util.List;

public record ExtractedOrderResponse(
        String receiverName,
        String receiverPhone,
        String receiverAddress,
        String ward,
        String district,
        String city,
        String itemDescription,
        BigDecimal codAmount,
        String deliveryNote,
        List<String> missingFields,
        AiConfidence confidence
) {
}
