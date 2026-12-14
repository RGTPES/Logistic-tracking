# Báo cáo Kiểm thử QA (Integration, Security, E2E User Journeys & Regression)

Tài liệu này tổng hợp bộ kiểm thử cấp QA/Tester được lưu trực tiếp trong mã nguồn dự án (`backend/src/test` và `frontend/src/**/__tests__`), kiểm chứng từ tầng HTTP API + Spring Security + Validation cho tới thao tác người dùng nhiều bước trên giao diện React.

## 1. Tổng hợp kết quả thực thi mới nhất

| Tầng kiểm thử | Công cụ / Framework | Số lượng Test | Kết quả | Lệnh chạy lại |
| :--- | :--- | ---: | :--- | :--- |
| **Backend Unit Tests (Sprint 1–6 + 3-Strike + Reassign + 20 kịch bản AI)** | JUnit 5 + Mockito + `MockRestServiceServer` | 85 | **85 / 85 PASS** | `.\backend\mvnw.cmd -f .\backend\pom.xml test` |
| **Backend API Security & Contract Integration Tests** | Spring `@WebMvcTest` + `MockMvc` + Spring Security + JWT thật + `GlobalExceptionHandler` | 18 | **18 / 18 PASS** | `.\backend\mvnw.cmd -f .\backend\pom.xml test` |
| **Frontend Unit, Service & Component Tests** | Vitest 3.2.7 + React Testing Library | 30 | **30 / 30 PASS** | `npm --prefix .\frontend test` |
| **Frontend End-to-End User Journeys** | Vitest + React Testing Library (Full-page multi-step flows) | 5 | **5 / 5 PASS** | `npm --prefix .\frontend test` |
| **Frontend Production Type-Check & Bundle Build** | TypeScript (`tsc -b`) + Vite 6.4.6 | Build | **PASS** | `npm --prefix .\frontend run build` |
| **Tổng cộng hệ thống** | **Backend + Frontend** | **138 tests** | **100% PASS (`Failures: 0, Errors: 0`)** | — |

---

## 2. Ma trận Test Case QA — Backend Security & RBAC Integration

File: `backend/src/test/java/com/logistic/tracking/integration/SecurityAndRbacApiIntegrationTest.java` (`8` tests)

| Mã TC | Mức ưu tiên | Mô tả kịch bản kiểm thử | Đầu vào / Điều kiện | Kết quả mong đợi | Trạng thái |
| :--- | :---: | :--- | :--- | :--- | :---: |
| `qaSec01` | P0 | Chặn truy cập ẩn danh vào các endpoint cần bảo vệ | Gọi `GET /api/orders`, `/api/shippers`, `/api/incidents`, `POST /api/ai/extract-order`, `GET /api/dashboard/summary` không có header `Authorization` | HTTP `401 Unauthorized`, `error.code = "UNAUTHORIZED"` | **PASS** |
| `qaSec02` | P0 | Chặn JWT bị giả mạo / sai chữ ký | Header `Authorization: Bearer invalid.jwt.token` | HTTP `401 Unauthorized`, `error.code = "UNAUTHORIZED"` | **PASS** |
| `qaSec03` | P0 | Chặn JWT đã đăng xuất (nằm trong Redis Blacklist) | Token `ADMIN` hợp lệ nhưng `jti` bị đánh dấu blacklisted | HTTP `401 Unauthorized`, `error.code = "UNAUTHORIZED"` | **PASS** |
| `qaSec04` | P0 | Chặn `SHIPPER` gọi các API đặc quyền của `ADMIN` | Token `SHIPPER` + body hợp lệ gọi `POST /api/orders`, `PATCH /api/orders/{id}/assign`, `POST /api/shippers`, `PATCH /api/incidents/{id}`, `POST /api/ai/extract-order`, `GET /api/dashboard/summary` | HTTP `403 Forbidden`, `error.code = "FORBIDDEN"` | **PASS** |
| `qaSec05` | P0 | Cho phép tra cứu công khai không cần đăng nhập và chỉ trả PII đã che | `GET /api/public/track/LOG-20261211-PUB1` không kèm token | HTTP `200 OK`, trả `091****678` và `Quận 1, TP. Hồ Chí Minh` | **PASS** |
| `qaSec06` | P1 | Endpoint `/api/auth/login` mở công khai và validate input rỗng | `POST /api/auth/login` với `email=""`, `password=""` | HTTP `400 Bad Request`, `error.code = "VALIDATION_ERROR"` | **PASS** |
| `qaSec07` | P1 | `ADMIN` truy cập hợp lệ API Dashboard | `GET /api/dashboard/summary` với token `ADMIN` | HTTP `200 OK`, trả đúng JSON KPI | **PASS** |
| `qaSec08` | P1 | `SHIPPER` truy cập API danh sách đơn và sự cố thuộc phạm vi | `GET /api/orders` và `GET /api/incidents` với token `SHIPPER` | HTTP `200 OK`, `success = true` | **PASS** |

---

## 3. Ma trận Test Case QA — Backend Validation, Contract & Workflow Integration

File: `backend/src/test/java/com/logistic/tracking/integration/OrderIncidentAiApiIntegrationTest.java` (`10` tests)

| Mã TC | Mức ưu tiên | Mô tả kịch bản kiểm thử | Đầu vào / Điều kiện | Kết quả mong đợi | Trạng thái |
| :--- | :---: | :--- | :--- | :--- | :---: |
| `qaApi01` | P0 | Validate chặt dữ liệu tạo đơn không hợp lệ | `POST /api/orders` với `receiverName=""`, `receiverPhone=""`, `codAmount=-5000` | HTTP `400`, `error.code = "VALIDATION_ERROR"`, kèm chi tiết lỗi từng trường | **PASS** |
| `qaApi02` | P0 | Tạo đơn thành công trả HTTP `201` & `deliveryAttempts = 0` | `POST /api/orders` với payload đầy đủ bằng token `ADMIN` | HTTP `201 Created`, `trackingCode` và `deliveryAttempts = 0` | **PASS** |
| `qaApi03` | P1 | Validate thiếu `shipperId` khi phân công đơn | `PATCH /api/orders/{id}/assign` không có `shipperId` | HTTP `400`, `error.code = "VALIDATION_ERROR"`, có `details.shipperId` | **PASS** |
| `qaApi04` | P0 | Áp dụng quy tắc **3-Strike Rule** ở tầng HTTP | `PATCH /api/orders/{id}/status` chuyển `RETURNED` với `explicitReject=false` khi chưa đủ 3 lần | HTTP `400`, `error.code = "RETURN_BLOCKED_THREE_STRIKE"` | **PASS** |
| `qaApi05` | P0 | Chuyển `RETURNED` thành công khi truyền cờ `explicitReject = true` | `PATCH /api/orders/{id}/status` với `{"toStatus":"RETURNED","explicitReject":true}` | HTTP `200`, truyền đúng cờ xuống Service và trả `status = "RETURNED"` | **PASS** |
| `qaApi06` | P1 | Validate mô tả sự cố không được bỏ trống | `POST /api/orders/{id}/incidents` với `description="   "` | HTTP `400`, `error.code = "VALIDATION_ERROR"`, có `details.description` | **PASS** |
| `qaApi07` | P0 | `SHIPPER` gửi báo cáo sự cố hợp lệ trả `201 Created` | `POST /api/orders/{id}/incidents` với `markOrderFailed=true` | HTTP `201 Created`, `status = "OPEN"` | **PASS** |
| `qaApi08` | P1 | Validate tin nhắn rỗng khi gọi AI trích xuất | `POST /api/ai/extract-order` với `rawMessage=""` | HTTP `400`, `error.code = "VALIDATION_ERROR"`, có `details.rawMessage` | **PASS** |
| `qaApi09` | P1 | Phản hồi đúng HTTP `429` khi vượt Redis rate limit AI | `OrderExtractionService` ném `AI_RATE_LIMIT_EXCEEDED` | HTTP `429 Too Many Requests`, `error.code = "AI_RATE_LIMIT_EXCEEDED"` | **PASS** |
| `qaApi10` | P1 | Tra cứu mã vận đơn không tồn tại trả `404` chuẩn JSON | `GET /api/public/track/LOG-UNKNOWN` | HTTP `404 Not Found`, `error.code = "TRACKING_CODE_NOT_FOUND"` | **PASS** |

---

## 4. Ma trận Test Case QA — Frontend End-to-End User Journeys

File: `frontend/src/pages/__tests__/QaUserJourneys.test.tsx` (`5` full-page journeys)

| Mã TC | Mức ưu tiên | Luồng thao tác người dùng | Kết quả quan sát thực tế trên DOM | Trạng thái |
| :--- | :---: | :--- | :--- | :---: |
| `QA-E2E-01` | P0 | **Admin tạo đơn bằng AI**: Mở `OrdersPage` → bấm `Tạo đơn mới` → dán tin nhắn khách thiếu Phường/Xã → bấm `Trích xuất thông tin` → kiểm tra cảnh báo vàng → bấm `Tạo đơn hàng` | Form tự điền `0918777666`, hiện cảnh báo thiếu `Phường / Xã`, lưu xong hiện thông báo `Đã tạo đơn hàng LOG-...` và tăng tổng số đơn từ `8` lên `9` | **PASS** |
| `QA-E2E-02` | P0 | **Admin kiểm soát 3-Strike Rule**: Mở đơn `FAILED` (`LOG-20261209-0038`, `1/3`) → chọn trạng thái `Đã hoàn hàng` → kiểm tra khóa nút → tích `Khách hàng từ chối nhận dứt khoát` → xác nhận | Hiển thị nhãn `Thất bại: 1/3 lần`, hộp cảnh báo `Quy tắc 3-Strike`, nút `Cập nhật trạng thái` bị disable khi chưa tích xác nhận, bật lại ngay khi tích và chuyển đơn sang `Đã hoàn hàng` | **PASS** |
| `QA-E2E-03` | P0 | **Shipper tác nghiệp cô lập theo tài khoản**: Mở `ShipperOrdersPage` dưới tài khoản `Trần Văn Giao` → kiểm tra không thấy đơn của tài xế khác (`LOG-20261209-0011`) → bấm 1 chạm `Giao thành công` trên đơn `LOG-20261209-0014` | Không hiển thị đơn của tài xế khác; sau 1 chạm, thông báo `Đơn LOG-20261209-0014 đã chuyển sang Giao thành công.` xuất hiện | **PASS** |
| `QA-E2E-04` | P0 | **Khách hàng tra cứu công khai (Negative + Positive)**: Nhập mã không tồn tại `LOG-NONEXISTENT-999` → tra cứu → nhập lại mã hợp lệ `LOG-20261209-0014` → kiểm tra ẩn PII | Báo lỗi rõ ràng khi sai mã; khi đúng mã hiển thị `091****678` và `Quận 1, TP. Hồ Chí Minh`, tuyệt đối không lộ số nhà `45 Lê Lợi` | **PASS** |
| `QA-E2E-05` | P0 | **Admin gợi ý khu vực, cảnh báo lệch quận & đổi tài xế ở `ASSIGNED`**: Mở đơn Quận 1 (`LOG-20261209-0022`) → xác nhận tài xế Quận 1 đứng đầu `[Đúng khu vực]` → chọn tài xế Quận 7 thấy cảnh báo vàng & vẫn gán tăng cường được → đổi lại cho tài xế Quận 1 khi đơn đang ở `ASSIGNED` | Gợi ý đúng tuyến; cảnh báo lệch khu vực xuất hiện khi chọn Quận 7; nút đổi tài xế khóa khi chọn trùng và mở khi chọn tài xế khác, ghi nhận lịch sử đổi tài xế | **PASS** |
