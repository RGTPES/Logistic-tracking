package com.logistic.tracking.order.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

public record CreateOrderRequest(
        @NotBlank(message = "Tên người nhận không được để trống")
        @Size(max = 150, message = "Tên người nhận tối đa 150 ký tự")
        String receiverName,

        @NotBlank(message = "Số điện thoại người nhận không được để trống")
        @Size(max = 30, message = "Số điện thoại người nhận tối đa 30 ký tự")
        String receiverPhone,

        @NotBlank(message = "Địa chỉ người nhận không được để trống")
        String receiverAddress,

        @Size(max = 100, message = "Phường/Xã tối đa 100 ký tự")
        String ward,

        @Size(max = 100, message = "Quận/Huyện tối đa 100 ký tự")
        String district,

        @Size(max = 100, message = "Tỉnh/Thành phố tối đa 100 ký tự")
        String city,

        String itemDescription,

        @DecimalMin(value = "0.0", inclusive = true, message = "Tiền thu hộ (COD) không được âm")
        BigDecimal codAmount,

        String deliveryNote,

        String rawMessage
) {
}
