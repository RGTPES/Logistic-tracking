# AGENT.MD — Quy định chung cho Dự án Logistics Order Tracking

Tài liệu này quy định các nguyên tắc kiến trúc, tiêu chuẩn mã nguồn, ràng buộc nghiệp vụ, bảo mật và quy trình kiểm thử mà mọi AI agent / lập trình viên phải tuân thủ khi làm việc trên monorepo `d:\FORCODE\logistic`.

---

## 1. Tổng quan dự án & Tài liệu tham chiếu

- **Stack chính**:
  - **Backend (`backend/`)**: Spring Boot 3.4.3, Java 17 (Maven Wrapper `mvnw.cmd`), Spring Security + JWT (`jjwt`), Spring Data JPA, Flyway, Spring Data Redis, Springdoc OpenAPI, Google Gemini REST API (`gemini-3.5-flash-lite` qua `RestClient`).
  - **Frontend (`frontend/`)**: React + TypeScript + Vite + Tailwind CSS + Axios + Vitest.
  - **Database & Cache (`docker-compose.yml`)**: PostgreSQL 16 (`5432`) + Redis 7 (`6379`).
- **Tài liệu chuẩn bắt buộc tham chiếu trước khi sửa lớn**:
  - Đặc tả yêu cầu: `docs/SRS.md`
  - Lộ trình Sprint: `docs/SPRINT_PLAN.md`
  - Báo cáo test Backend & Frontend: `docs/BACKEND_TEST_REPORT.md`, `docs/FRONTEND_TEST_REPORT.md`
  - Hướng dẫn chạy: `README.md`

---

## 2. Nguyên tắc làm việc chung

1. **Làm dứt điểm từng phần**: Hoàn thành trọn vẹn (code + unit test + verify chạy xanh) theo từng module/sprint trước khi chuyển sang phần khác; không sửa lan man ngoài phạm vi yêu cầu.
2. **Đọc trước khi sửa**: Chỉ sửa code sau khi đã đọc đúng file/hàm liên quan; tuyệt đối không đoán tên symbol, đường dẫn hoặc cột DB.
3. **Đồng bộ hợp đồng API 1-1**: Mọi thay đổi ở DTO Backend (`record`) phải đối chiếu khớp hoàn toàn về tên trường, kiểu dữ liệu và giá trị enum với `frontend/src/types/*.ts` và `frontend/src/services/*.ts`.
4. **Ngôn ngữ giao diện & thông báo lỗi**: Giao diện người dùng và thông báo lỗi nghiệp vụ (`AppException`) dùng **tiếng Việt có dấu rõ ràng, lịch sự**.
5. **Trung thực kiểm thử**: Chỉ kết luận hoàn thành sau khi đã chạy lệnh test/build tương ứng sau lần sửa cuối cùng và quan sát kết quả pass thực tế.

---

## 3. Quy định Backend (Spring Boot / Java 17)

1. **Không dùng Lombok**:
   - Dùng Java 17 `record` cho DTO request/response.
   - Dùng constructor, getter/setter tường minh cho JPA `@Entity`.
2. **Kiến trúc Package-by-Feature** (`com.logistic.tracking.*`):
   - Giữ đúng ranh giới module: `auth`, `user`, `shipper`, `order`, `incident`, `tracking`, `ai`, `dashboard`, `config`, `common`.
   - Mọi API response chuẩn hóa qua `ApiResponse<T>` (`ok(data)` / `fail(code, message)`) và lỗi nghiệp vụ ném `AppException(HttpStatus, errorCode, message)`.
3. **Database, Flyway & JPA**:
   - `spring.jpa.hibernate.ddl-auto: validate` và `spring.jpa.open-in-view: false` đang bật.
   - Không sửa trực tiếp schema bằng tay; mọi thay đổi bảng/cột phải đi qua Flyway migration mới (ví dụ `V2__...sql`), giữ nguyên `V1__init_schema.sql`.
   - Dùng `JOIN FETCH` hoặc truy vấn theo lô (`IN :ids`) ở repository để tránh `LazyInitializationException` và lỗi N+1 query.
4. **Nghiệp vụ & Tính toàn vẹn giao dịch (`@Transactional`)**:
   - Mọi chuyển trạng thái đơn hàng phải đi qua `OrderStateMachine.validateTransition(...)` — tuyệt đối không cho phép nhảy cóc trạng thái.
   - Cập nhật `orders.status`, ghi `order_status_history` và xóa cache (`TrackingCacheService.evict`) phải thực hiện đồng bộ khi giao dịch thành công.
5. **Phân quyền & Chống IDOR**:
   - Endpoint quản trị bắt buộc gắn `@PreAuthorize("hasRole('ADMIN')")`.
   - Khi `principal.role() == UserRole.SHIPPER`, Service **bắt buộc** đối chiếu quyền sở hữu đơn (`order.shipper.id == currentShipper.id`); vi phạm ném `403 FORBIDDEN`.
6. **Redis Graceful Fallback**:
   - Mọi thao tác đọc/ghi/xóa cache hoặc kiểm tra rate limit trên Redis (`track:*`, `dashboard:summary:*`, `ai:*`, `auth:blacklist:*`) phải bọc `try/catch (RuntimeException)` và log `WARN` để hệ thống fallback mượt về PostgreSQL/LLM nếu Redis tạm thời gián đoạn (trừ `AppException` nghiệp vụ như `429 AI_RATE_LIMIT_EXCEEDED`).

---

## 4. Quy định Tích hợp Gemini AI

1. **Structured JSON & Timeout**:
   - Luôn gọi Gemini API qua `GeminiClientService` với `responseMimeType: "application/json"`, `responseSchema` tường minh và timeout `15–20s`.
   - Hỗ trợ retry tối đa `1` lần khi LLM trả JSON sai định dạng trước khi trả lỗi `502 AI_INVALID_RESPONSE`.
2. **Bảo mật API Key & Không làm hỏng luồng thủ công**:
   - `GEMINI_API_KEY` chỉ lưu ở `.env` (được `.gitignore` chặn) và nạp qua Spring Backend (`spring.config.import`); **tuyệt đối không** đưa key lên Frontend, không hardcode và không log giá trị key.
   - Nếu thiếu key (`503 AI_NOT_CONFIGURED`), quá rate limit (`429`) hoặc lỗi mạng (`502`), luồng nhập đơn thủ công và xử lý sự cố thủ công vẫn phải hoạt động bình thường.
3. **Chống ảo giác (Anti-Hallucination) & Khôi phục dấu tiếng Việt**:
   - **AI #1 (`OrderExtractionService`)**: chỉ khôi phục dấu tiếng Việt tự nhiên cho các từ đã có trong tin nhắn; cấm bịa thêm chi tiết (SĐT, số nhà, size, giờ giao) và giữ nguyên mã SKU/tên riêng kỹ thuật. Khi thay đổi prompt/schema trích xuất, nâng phiên bản `CACHE_KEY_PREFIX` (hiện tại là `ai:extract:v2:`) để tránh dính cache Redis cũ.
   - **AI #2 (`IncidentSummaryService`)**: nếu 0 sự cố thì trả về kết quả rỗng ngay (không gọi LLM); luôn ép `totalIncidents = incidents.size()` theo DB và lọc bỏ mọi `trackingCode` không tồn tại trong dữ liệu thật.

---

## 5. Quy định Frontend (React / TypeScript)

1. **Giữ hợp đồng & Che thông tin nhạy cảm**:
   - Trang công khai `/track` không được hiển thị SĐT gốc hoặc số nhà chi tiết (`trackingMask.ts`).
2. **Tránh sót dữ liệu form khi dùng AI**:
   - Trong `CreateOrderModal`, mỗi lần trích xuất AI thành công phải cập nhật/reset toàn bộ các trường từ payload mới (`?? ''`, COD mặc định `'0'`) để không giữ lại dữ liệu cũ của tin nhắn trước.
   - Luôn tách riêng luồng `Demo Mode` (`localStorage`) khỏi API thật và không làm hỏng trải nghiệm nhập tay khi AI lỗi.

---

## 6. Môi trường Windows, Bảo mật & Kiểm thử bắt buộc

- **Shell trên máy phát triển**: Windows PowerShell 5.1 — không dùng `&&` hoặc `||`; dùng `;` và kiểm tra `$LASTEXITCODE`.
- **An toàn thông tin**: Không commit `.env`, không tắt kiểm tra quyền/JWT ở `SecurityConfig`, không bỏ qua validation đầu vào.
- **Lệnh kiểm thử bắt buộc sau khi sửa code**:
  - **Backend**:
    ```powershell
    .\backend\mvnw.cmd -f .\backend\pom.xml test
    ```
  - **Frontend**:
    ```powershell
    npm --prefix .\frontend test; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }; npm --prefix .\frontend run build
    ```
