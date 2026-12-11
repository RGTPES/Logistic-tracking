package com.logistic.tracking.tracking;

import org.springframework.util.StringUtils;

import java.util.ArrayList;
import java.util.List;

public final class TrackingMaskingUtils {

    private TrackingMaskingUtils() {
    }

    public static String maskPhoneNumber(String phone) {
        String clean = phone == null ? "" : phone.trim();
        if (clean.isEmpty()) {
            return "Đang cập nhật";
        }
        if (clean.length() <= 4) {
            return "****";
        }
        if (clean.length() <= 6) {
            return clean.substring(0, 2) + "**" + clean.substring(clean.length() - 2);
        }
        return clean.substring(0, 3)
                + "*".repeat(clean.length() - 6)
                + clean.substring(clean.length() - 3);
    }

    public static String maskAddressPublic(String district, String city) {
        List<String> parts = new ArrayList<>(2);
        if (StringUtils.hasText(district)) {
            parts.add(district.trim());
        }
        if (StringUtils.hasText(city)) {
            parts.add(city.trim());
        }
        if (parts.isEmpty()) {
            return "Đang cập nhật khu vực";
        }
        return String.join(", ", parts);
    }
}
