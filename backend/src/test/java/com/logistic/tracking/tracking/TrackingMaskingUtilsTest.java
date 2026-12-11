package com.logistic.tracking.tracking;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;

class TrackingMaskingUtilsTest {

    @Test
    void maskPhoneNumber_masksSensitivelyMatchingFrontendParity() {
        assertEquals("091****678", TrackingMaskingUtils.maskPhoneNumber("0912345678"));
        assertEquals("09**34", TrackingMaskingUtils.maskPhoneNumber(" 091234 "));
        assertEquals("****", TrackingMaskingUtils.maskPhoneNumber("1234"));
        assertEquals("Đang cập nhật", TrackingMaskingUtils.maskPhoneNumber("   "));
        assertEquals("Đang cập nhật", TrackingMaskingUtils.maskPhoneNumber(null));
    }

    @Test
    void maskAddressPublic_returnsOnlyDistrictAndCity() {
        assertEquals("Quận 1, TP.HCM", TrackingMaskingUtils.maskAddressPublic("Quận 1", "TP.HCM"));
        assertEquals("Hà Nội", TrackingMaskingUtils.maskAddressPublic(null, " Hà Nội "));
        assertEquals("Quận 7", TrackingMaskingUtils.maskAddressPublic("Quận 7", "  "));
        assertEquals("Đang cập nhật khu vực", TrackingMaskingUtils.maskAddressPublic(null, "  "));
    }
}
