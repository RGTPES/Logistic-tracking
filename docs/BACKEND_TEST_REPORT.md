# Báo cáo Kiểm thử Unit Test Backend (Sprint 1 – Sprint 6)

- **Lệnh thực thi**: `d:\FORCODE\logistic\backend\mvnw.cmd -f d:\FORCODE\logistic\backend\pom.xml test`
- **Kết quả**: `BUILD SUCCESS` (exit code `0`)
- **Tổng hợp Surefire (Unit Tests)**: `Tests run: 85, Failures: 0, Errors: 0, Skipped: 0` (tổng cộng gồm 18 API/Security Integration Tests trong `QA_TEST_REPORT.md` là `103 / 103` pass)
- **Biên dịch**: `83` main source files, `16` test source files (`javac` release 17)

## Chi tiết theo từng Test Class

| Sprint | Test Class | Số Test | Failures | Errors | Skipped | Phạm vi kiểm thử chính |
| :--- | :--- | ---: | ---: | ---: | ---: | :--- |
| Sprint 1 | `com.logistic.tracking.auth.AuthServiceTest` | 4 | 0 | 0 | 0 | Đăng nhập, kiểm tra tài khoản khóa, đăng xuất blacklist JTI, lấy user hiện tại |
| Sprint 1 | `com.logistic.tracking.auth.JwtServiceTest` | 3 | 0 | 0 | 0 | Sinh/parse JWT, chữ ký và hạn sử dụng token |
| Sprint 1 | `com.logistic.tracking.auth.TokenBlacklistServiceTest` | 2 | 0 | 0 | 0 | Thu hồi token vào Redis và fallback khi Redis lỗi |
| Sprint 1 | `com.logistic.tracking.shipper.ShipperServiceTest` | 4 | 0 | 0 | 0 | CRUD shipper, kiểm tra trùng email, cập nhật trạng thái |
| Sprint 2 | `com.logistic.tracking.order.OrderStateMachineTest` | 5 | 0 | 0 | 0 | Quy tắc chuyển trạng thái 8 bước, phân quyền `ADMIN`/`SHIPPER` & quy tắc 3-Strike hoàn đơn |
| Sprint 2 | `com.logistic.tracking.order.OrderServiceTest` | 13 | 0 | 0 | 0 | Tạo đơn (`LOG-YYYYMMDD-XXXX`), phân công & đổi tài xế ở `ASSIGNED`, chuyển trạng thái, tăng `deliveryAttempts` & chặn hoàn đơn < 3 lần, chặn IDOR, batch history & evict cache |
| Sprint 3 | `com.logistic.tracking.incident.IncidentServiceTest` | 5 | 0 | 0 | 0 | Báo sự cố (kèm tùy chọn `markOrderFailed`), chặn IDOR, cập nhật `RESOLVED`/`resolvedAt` |
| Sprint 3 | `com.logistic.tracking.tracking.PublicTrackingServiceTest` | 3 | 0 | 0 | 0 | Cache hit Redis, cache miss query DB + che SĐT/địa chỉ, lỗi 404 |
| Sprint 3 | `com.logistic.tracking.tracking.TrackingCacheServiceTest` | 4 | 0 | 0 | 0 | Đọc/ghi cache Redis TTL 60s, chuẩn hóa key `track:*`, evict, fallback khi Redis lỗi |
| Sprint 3 | `com.logistic.tracking.tracking.TrackingMaskingUtilsTest` | 2 | 0 | 0 | 0 | Che SĐT và chỉ giữ `district, city` khớp với frontend `trackingMask.ts` |
| Sprint 4 | `com.logistic.tracking.ai.AiRedisServiceTest` | 4 | 0 | 0 | 0 | SHA-256 hash, rate limit `ai:ratelimit:{userId}` (429), fallback khi Redis lỗi, cache 15 phút |
| Sprint 4–5 | `com.logistic.tracking.ai.AiScenariosUnitTest` | 20 | 0 | 0 | 0 | Bộ 20 kịch bản AI: khôi phục dấu tiếng Việt, `ko thu ho`, `1.25tr`, `+84`, tin rác, prompt injection, rate limit 429, retry JSON lỗi, Gemini 404/empty, lọc mã đơn ảo & scope ORDER/SHIPPER |
| Sprint 4 | `com.logistic.tracking.ai.GeminiClientServiceTest` | 3 | 0 | 0 | 0 | Lỗi 503 khi thiếu key, gọi API qua `MockRestServiceServer` + strip markdown fence, lỗi 502 server error |
| Sprint 4 | `com.logistic.tracking.ai.OrderExtractionServiceTest` | 5 | 0 | 0 | 0 | Cache hit, chuẩn hóa JSON đơn hàng, retry 1 lần khi JSON lỗi, throw 502 khi lỗi 2 lần, xử lý tin nhắn rác `LOW` |
| Sprint 5 | `com.logistic.tracking.ai.IncidentSummaryServiceTest` | 5 | 0 | 0 | 0 | Shortcut khi 0 sự cố, cache hit, chống AI bịa `trackingCode` + ép `totalIncidents`, lưu JSONB, retry & 502, danh sách lịch sử |
| Sprint 6 | `com.logistic.tracking.dashboard.DashboardServiceTest` | 3 | 0 | 0 | 0 | Cache hit Redis TTL 30s, tính toán đầy đủ KPI từ repository, fallback an toàn khi rỗng/Redis lỗi |
| **Tổng Unit Tests** | **16 unit test classes** | **85** | **0** | **0** | **0** | **100% Pass** |
