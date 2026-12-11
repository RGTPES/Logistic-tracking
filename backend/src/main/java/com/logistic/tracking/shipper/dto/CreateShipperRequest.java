package com.logistic.tracking.shipper.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CreateShipperRequest(
        @NotBlank(message = "Họ và tên không được để trống")
        @Size(max = 150, message = "Họ và tên tối đa 150 ký tự")
        String fullName,

        @NotBlank(message = "Email không được để trống")
        @Email(message = "Email không hợp lệ")
        String email,

        @NotBlank(message = "Mật khẩu không được để trống")
        @Size(min = 6, max = 100, message = "Mật khẩu tối thiểu 6 ký tự")
        String password,

        @NotBlank(message = "Số điện thoại không được để trống")
        @Size(max = 30, message = "Số điện thoại tối đa 30 ký tự")
        String phone,

        @NotBlank(message = "Loại phương tiện không được để trống")
        @Size(max = 50, message = "Loại phương tiện tối đa 50 ký tự")
        String vehicleType,

        @NotBlank(message = "Biển số xe không được để trống")
        @Size(max = 30, message = "Biển số xe tối đa 30 ký tự")
        String licensePlate,

        @NotBlank(message = "Khu vực phụ trách không được để trống")
        @Size(max = 150, message = "Khu vực tối đa 150 ký tự")
        String currentArea
) {
}
