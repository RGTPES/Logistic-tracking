# KẾ HOẠCH CHIA SPRINT (SOLO DEVELOPER — ĐI TỪ A ĐẾN B)
## Dự án: Hệ thống Theo dõi Đơn Giao Hàng (Đề tài 15)
**Tech Stack đã chốt:** React (Vite + TypeScript + Tailwind CSS) + Spring Boot 3 (Java 17) + PostgreSQL 16 + Redis 7 + Google Gemini API (`gemini-2.5-flash`)

> **Nguyên tắc vàng cho làm cá nhân (Chống lan man & chống sai):**
> 1. **Dứt điểm từng Sprint (Vertical Slice):** Xong trọn bộ `Database → API → UI → Test` của Sprint hiện tại rồi mới sang Sprint tiếp theo.
> 2. **Nghiệp vụ trước, AI sau:** Hoàn thiện 100% luồng Logistics truyền thống (Sprint 0 → 3) trước khi gắn AI (Sprint 4 → 5). Nếu AI lỗi, hệ thống gốc vẫn chạy hoàn hảo.
> 3. **Không tối ưu sớm, không thêm tính năng ngoài SRS:** Mọi ý tưởng phát sinh ghi vào mục "Backlog để sau", tuyệt đối không chèn ngang vào Sprint đang chạy.

---

## Tổng quan lộ trình từ A → B (7 Sprints — ~3.5 đến 4 tuần)

```mermaid
flowchart LR
    S0["Sprint 0<br/>Nền tảng & DB<br/>(2 ngày)"] --> S1["Sprint 1<br/>Auth & Shipper<br/>(3 ngày)"]
    S1 --> S2["Sprint 2<br/>Đơn hàng & Trạng thái<br/>(5 ngày)"]
    S2 --> S3["Sprint 3<br/>Sự cố & Tracking<br/>(4 ngày)"]
    S3 --> S4["Sprint 4<br/>AI #1: Trích đơn<br/>(3 ngày)"]
    S4 --> S5["Sprint 5<br/>AI #2: Tóm tắt sự cố<br/>(3 ngày)"]
    S5 --> S6["Sprint 6<br/>Dashboard & Chốt Demo<br/>(3 ngày)"]
```

---

## Sprint 0: Khởi tạo Nền tảng & Khóa Thiết kế (2 ngày)
**Mục tiêu:** Dựng khung dự án sạch (`backend/` + `frontend/` + Docker PostgreSQL & Redis), migration + dữ liệu mẫu sẵn sàng. Chưa code tính năng nghiệp vụ.

### Danh sách công việc (Làm theo thứ tự)
1. [x] Tạo `docker-compose.yml` chạy **PostgreSQL 16** và **Redis 7**, kèm `.env.example`.
2. [x] Khởi tạo **Backend (`backend/`)**: Spring Boot 3.4.x (Java 17) kèm **Maven Wrapper (`mvnw` / `mvnw.cmd`)**, cấu hình `application.yml` (JPA, Flyway, Redis, Jackson, Springdoc OpenAPI, Gemini config).
3. [x] Viết Flyway Migration `V1__init_schema.sql` tạo đủ 6 bảng trong PostgreSQL (`users`, `shippers`, `orders`, `order_status_history`, `incidents`, `ai_incident_summaries`).
4. [x] Viết `DataSeeder` (chạy khi dev) tạo dữ liệu mẫu: 1 tài khoản `ADMIN`, 2 tài khoản `SHIPPER`.
5. [x] Tạo chuẩn `ApiResponse<T>` (`{ success, data, error }`), `GlobalExceptionHandler` (`@RestControllerAdvice`), cấu hình CORS và mở Swagger UI (`/swagger-ui.html`).
6. [x] Viết `GET /api/health` kiểm tra thực tế cả kết nối **PostgreSQL** và **Redis**.
7. [x] Khởi tạo **Frontend (`frontend/`)**: React + Vite + TypeScript + Tailwind CSS + React Router + Axios client gọi được `GET /api/health` và hiển thị layout khung cơ bản.

### Tiêu chí hoàn thành (Definition of Done — DoD)
- *(Đã verify compile/build)* Backend `mvnw.cmd test-compile` (Java 17) và Frontend `npm run build` (`tsc -b && vite build`) thành công 0 lỗi.
- *(Chạy kiểm tra thực tế trên máy)* `docker compose up -d` bật PostgreSQL + Redis, `./mvnw.cmd spring-boot:run` và `npm run dev`, gọi `GET /api/health` trả về `200 OK` với PostgreSQL `UP` và Redis `UP`, DB có đủ 6 bảng + 1 Admin + 2 Shipper mẫu.

---

## Sprint 1: Xác thực (Auth) & Quản lý Shipper (3 ngày)
**Mục tiêu:** Đăng nhập/đăng xuất được với JWT + Redis blacklist, phân quyền đúng giữa Admin và Shipper, quản lý được danh sách Shipper.

### Danh sách công việc
1. [ ] **Backend Auth (Spring Security + JWT + Redis):**
   - Cấu hình `SecurityFilterChain`, `BCryptPasswordEncoder`, `JwtAuthenticationFilter`.
   - Viết `POST /api/auth/login`, `POST /api/auth/logout` (lưu `auth:blacklist:{jti}` vào Redis với TTL bằng thời gian sống còn lại của token), `GET /api/auth/me`, bảo vệ role bằng `@PreAuthorize("hasRole('ADMIN')")`.
2. [ ] **Frontend Auth:** Làm trang Login, `AuthContext` + `ProtectedRoute`, tự đính kèm Bearer token trong Axios interceptor, hiển thị menu theo role.
3. [ ] **Backend Shipper:** Viết CRUD `GET /api/shippers`, `POST /api/shippers` (`@Transactional` tạo đồng thời `users` + `shippers`), `PATCH /api/shippers/{id}` (cập nhật xe/khu vực/trạng thái `AVAILABLE|BUSY|OFFLINE`), `PATCH /api/shippers/{id}/toggle-active`.
4. [ ] **Frontend Shipper:** Trang danh sách Shipper (lọc theo trạng thái, tìm kiếm), Form tạo mới & sửa Shipper.
5. [ ] **Test dứt điểm Sprint 1:** Dùng tài khoản `SHIPPER` gọi API tạo Shipper → phải bị chặn `403 Forbidden`; gọi `POST /api/auth/logout` rồi dùng lại token cũ → phải bị chặn `401 Unauthorized`.

### Tiêu chí hoàn thành (DoD)
- Admin đăng nhập được, tạo/sửa/đổi trạng thái Shipper thành công và dữ liệu lưu đúng PostgreSQL.
- Shipper đăng nhập được, thấy giao diện riêng của Shipper và không truy cập được trang quản trị Admin.
- Logout vô hiệu hóa JWT ngay lập tức qua Redis blacklist.

---

## Sprint 2: Quản lý Đơn hàng & Luồng Trạng thái (5 ngày) — *Trọng tâm cốt lõi*
**Mục tiêu:** Hoàn thiện toàn bộ vòng đời đơn hàng từ lúc tạo → gán shipper → shipper cập nhật trạng thái → kết thúc.

### Danh sách công việc
1. [ ] **Backend Order CRUD:**
   - `POST /api/orders`: Tạo đơn thủ công, tự sinh `tracking_code` duy nhất, ghi dòng lịch sử đầu tiên (`null → PENDING`) trong `@Transactional`.
   - `GET /api/orders`: Danh sách đơn có phân trang (`Pageable`), tìm kiếm (`tracking_code`, tên, SĐT), lọc theo `status`, `shipper_id`, `date`. (Nếu là `SHIPPER` thì tự động chỉ trả về đơn của shipper đó).
   - `GET /api/orders/{id}`: Chi tiết đơn kèm `order_status_history`.
2. [ ] **Backend State Machine (Quan trọng — không được làm ẩu):**
   - Viết class `OrderStateMachine` kiểm tra `canTransition(fromStatus, toStatus, role)` theo đúng bảng chuyển trạng thái trong `SRS.md`.
   - `PATCH /api/orders/{id}/assign`: Admin gán shipper (`PENDING/FAILED → ASSIGNED`).
   - `PATCH /api/orders/{id}/status`: Cập nhật trạng thái + ghi `order_status_history` trong 1 `@Transactional` (và chuẩn bị hook xóa cache `track:{tracking_code}` ở Redis).
3. [ ] **Frontend Admin — Đơn hàng:**
   - Trang danh sách đơn (bộ lọc trạng thái dạng tab/dropdown, ô tìm kiếm, badge màu trạng thái).
   - Form tạo đơn thủ công (chuẩn bị sẵn cấu trúc form sạch để Sprint 4 gắn nút AI điền tự động).
   - Trang chi tiết đơn: hiện thông tin đơn, nút "Phân công Shipper", nút chuyển trạng thái hợp lệ, và **Timeline lịch sử trạng thái**.
4. [ ] **Frontend Shipper — Đơn của tôi:**
   - Giao diện gọn (mobile-friendly) liệt kê các đơn được giao cho mình.
   - Các nút bấm 1 chạm đúng ngữ cảnh: `Đã lấy hàng` → `Bắt đầu giao` → `Giao thành công` / `Giao thất bại`.
5. [ ] **Test dứt điểm Sprint 2:**
   - Test đi hết luồng chuẩn: `PENDING → ASSIGNED → PICKED_UP → IN_TRANSIT → DELIVERED`.
   - Test luồng thất bại & giao lại: `IN_TRANSIT → FAILED → ASSIGNED → DELIVERED`.
   - Test gọi API nhảy cóc trạng thái (VD: `PENDING → DELIVERED`) → hệ thống phải từ chối `400 Bad Request`.

### Tiêu chí hoàn thành (DoD)
- Vòng đời đơn hàng chạy trơn tru giữa 2 vai trò Admin và Shipper.
- Mọi thay đổi trạng thái đều xuất hiện chính xác trên Timeline theo thứ tự thời gian.

---

## Sprint 3: Quản lý Sự cố & Trang Tra cứu Công khai (4 ngày)
**Mục tiêu:** Khép kín 100% nghiệp vụ Logistics truyền thống (chưa có AI).

### Danh sách công việc
1. [ ] **Backend Incidents:**
   - `POST /api/orders/{id}/incidents`: Shipper (đơn của mình) hoặc Admin báo cáo sự cố. Hỗ trợ tùy chọn `mark_order_failed: true` để chuyển đơn sang `FAILED` + ghi lịch sử trong cùng `@Transactional` (đồng thời evict cache Redis nếu đổi trạng thái đơn).
   - `GET /api/incidents`: Admin lấy danh sách sự cố (lọc theo `status`, `severity`, `incident_type`, `shipper_id`, khoảng ngày).
   - `PATCH /api/incidents/{id}`: Admin cập nhật trạng thái (`OPEN → IN_PROGRESS → RESOLVED`) và `resolution_note`.
2. [ ] **Frontend Incidents:**
   - Nút "Báo cáo sự cố" ngay trên trang chi tiết đơn hàng (cho cả Shipper và Admin).
   - Trang Quản lý Sự cố của Admin: bảng danh sách, bộ lọc, modal/panel xử lý sự cố và đóng sự cố.
3. [ ] **Backend & Frontend Public Tracking (tích hợp Redis Cache):**
   - `GET /api/public/track/{trackingCode}`: Không cần auth, đọc từ **Redis cache (`track:{tracking_code}`, TTL 60s)**; nếu cache miss mới query PostgreSQL và lưu lại vào Redis (có fallback nếu Redis lỗi). Trả về trạng thái hiện tại + timeline lịch sử (đã che SĐT và số nhà chi tiết).
   - Evict key `track:{tracking_code}` ngay lập tức mỗi khi đơn hàng đổi trạng thái ở Sprint 2/3.
   - Trang `/track`: Ô nhập mã vận đơn, hiển thị tiến trình giao hàng trực quan cho khách.
4. [ ] **Test dứt điểm Sprint 3:** Kiểm tra toàn bộ nghiệp vụ không-AI từ A đến Z, kiểm tra cache hit/evict trên Redis khi đơn đổi trạng thái, sửa sạch bug trước khi bước sang phần AI.

### Tiêu chí hoàn thành (DoD)
- Shipper báo sự cố → Admin thấy ngay trong danh sách sự cố → Admin xử lý và đóng sự cố thành công.
- Mở trình duyệt ẩn danh (chưa login) vào `/track`, nhập mã vận đơn xem được đúng lịch sử giao hàng và không bị lộ thông tin nhạy cảm; cập nhật trạng thái đơn thì `/track` phản ánh ngay dữ liệu mới (cache được evict đúng).

---

## Sprint 4: Tính năng AI #1 — Trích xuất Đơn hàng từ Tin nhắn tự do (3 ngày)
**Mục tiêu:** Dùng `LLM + Structured JSON` bóc tách tin nhắn khách gửi thành form tạo đơn chuẩn xác, an toàn.

### Danh sách công việc
1. [ ] **Backend AI Client & Schema (Spring `RestClient` + Jackson DTO):**
   - Tạo `LlmClientService` dùng Spring `RestClient` với API key từ `.env` / `application.yml`, cấu hình timeout 15–20s.
   - Tạo DTO `ExtractedOrderResponse` với Jackson + Jakarta Bean Validation (`receiverName`, `receiverPhone`, `receiverAddress`, `ward`, `district`, `city`, `itemDescription`, `codAmount`, `deliveryNote`, `missingFields`, `confidence`).
   - Viết System Prompt tối ưu cho tiếng Việt (xử lý viết tắt như `Q1`, `HCM`, `500k`, `sđt`, `ko thu hộ`) kèm Structured JSON Schema.
2. [ ] **Backend Endpoint + Redis Cache/Rate Limit:**
   - `POST /api/ai/extract-order`: Nhận `{ rawMessage }`, kiểm tra rate limit theo user (`ai:ratelimit:{userId}` trên Redis), kiểm tra cache `ai:extract:{sha256}` (TTL 15m); nếu miss thì gọi LLM, parse & validate DTO (lỗi parse thì retry 1 lần), lưu cache rồi trả về JSON chuẩn.
3. [ ] **Frontend Tích hợp vào Form Tạo đơn:**
   - Thêm khu vực "Nhập nhanh bằng AI" (ô textarea dán tin nhắn + nút "Trích xuất thông tin" + trạng thái loading).
   - Khi có kết quả: tự động đổ dữ liệu vào Form tạo đơn đã làm ở Sprint 2, lưu `raw_message` vào đơn, highlight vàng các ô thuộc `missing_fields` để Admin kiểm tra bổ sung trước khi bấm "Tạo đơn".
4. [ ] **Test dứt điểm Sprint 4 (Bộ test 10–15 tin nhắn thực tế):**
   - Tin nhắn đầy đủ thông tin.
   - Tin nhắn thiếu SĐT hoặc thiếu quận/phường (phải báo trong `missing_fields`).
   - Tin nhắn viết tắt không dấu (`gui a nam 0909111222 12 tran hung dao q5 2 ao cod 350k`).
   - Tin nhắn rác/không liên quan (không được crash, trả về các trường null + `confidence: "LOW"`).

### Tiêu chí hoàn thành (DoD)
- Dán tin nhắn tự do → điền đúng vào form trong < 5 giây → Admin sửa nhẹ (nếu cần) và lưu được thành đơn hàng thật.
- Nếu tắt mạng hoặc sai API key, hiển thị thông báo lỗi gọn gàng và Admin vẫn tạo đơn thủ công bình thường.

---

## Sprint 5: Tính năng AI #2 — Tóm tắt Sự cố Giao hàng (3 ngày)
**Mục tiêu:** Dùng `LLM + Structured JSON` tổng hợp nhanh sự cố để điều phối viên nắm vấn đề và có hành động xử lý.

### Danh sách công việc
1. [ ] **Backend AI Summarizer:**
   - Định nghĩa Jackson DTO `IncidentSummaryResponse` (`overview`, `totalIncidents`, `topCauses`, `criticalCases`, `recommendedActions`).
   - Viết `POST /api/ai/summarize-incidents`: Nhận bộ lọc (`orderId` hoặc `fromDate`, `toDate`, `shipperId`), truy vấn danh sách sự cố từ PostgreSQL. Nếu không có sự cố nào thì trả thông báo luôn (không gọi LLM tốn token).
   - Kiểm tra Redis cache `ai:summary:{sha256}` (TTL 15m) + rate limit; nếu miss thì gọi LLM trả về Structured JSON, validate DTO, lưu kết quả vào bảng `ai_incident_summaries` (JSONB) và trả về cho Frontend.
   - Viết `GET /api/ai/summaries`: Lấy lịch sử các bản tóm tắt gần đây.
2. [ ] **Frontend Hiển thị Báo cáo AI:**
   - Thêm nút "Tóm tắt sự cố bằng AI" ở 2 nơi: trang Quản lý Sự cố (tóm tắt theo bộ lọc hiện tại) và trang Chi tiết Đơn hàng (nếu đơn có từ 1 sự cố trở lên).
   - Thiết kế thẻ kết quả trực quan: Khối Tổng quan, Danh sách Nhóm nguyên nhân kèm số lượng, Cảnh báo Ca nghiêm trọng (link bấm vào mã đơn), và Checklist Hành động đề xuất.
3. [ ] **Test dứt điểm Sprint 5:**
   - Seed khoảng 10–15 sự cố đa dạng (sai địa chỉ, không nghe máy, hư hàng, kẹt xe) rồi chạy AI tóm tắt.
   - Kiểm tra số lượng `total_incidents` và mã đơn trong `critical_cases` có khớp dữ liệu thật trong DB hay không (tránh AI bịa mã đơn).

### Tiêu chí hoàn thành (DoD)
- Bấm nút tạo tóm tắt → nhận được báo cáo JSON hiển thị đẹp, bám sát dữ liệu thật trong DB và lưu lại được lịch sử.

---

## Sprint 6: Dashboard, Kiểm thử E2E & Đóng gói Báo cáo (3 ngày)
**Mục tiêu:** Hoàn thiện giao diện tổng quan, dọn bug cuối cùng và sẵn sàng chấm điểm/demo.

### Danh sách công việc
1. [ ] **Backend & Frontend Dashboard:**
   - `GET /api/dashboard/summary`: Trả về tổng đơn, số đơn theo từng trạng thái, tỷ lệ giao thành công, số sự cố đang `OPEN`, và 5 sự cố mới nhất (có thể cache nhẹ 30s trên Redis).
   - Trang Dashboard hiển thị 4 thẻ KPI + biểu đồ cột/tròn đơn giản + bảng sự cố cần xử lý ngay.
2. [ ] **Kiểm thử End-to-End (E2E Checklist):**
   - Luồng 1: Admin dán tin nhắn → AI trích xuất → Tạo đơn → Phân công Shipper.
   - Luồng 2: Shipper đăng nhập → Nhận đơn → Lấy hàng → Đang giao → Báo sự cố → Đơn chuyển `FAILED`.
   - Luồng 3: Admin xem sự cố → Chạy AI tóm tắt sự cố → Đóng sự cố → Gán giao lại → Shipper giao `DELIVERED`.
   - Luồng 4: Khách hàng mở `/track` nhập mã vận đơn → Xem đúng toàn bộ lịch sử từ đầu đến cuối.
3. [ ] **Hoàn thiện tài liệu & Demo:**
   - Viết `README.md` (hướng dẫn chạy `docker compose up -d`, `./mvnw.cmd spring-boot:run`, `npm run dev`, cấu hình `.env`, tài khoản demo).
   - Dọn `System.out.println` / `console.log` thừa, kiểm tra lại không commit file `.env` lên Git.

### Tiêu chí hoàn thành (DoD)
- Chạy mượt toàn bộ 4 luồng Demo không vấp lỗi nào.
- Repository sạch sẽ, đầy đủ `README.md`, `docs/SRS.md`, `docs/SPRINT_PLAN.md`.

---

## Mẹo giữ kỷ luật khi làm 1 mình (Anti-Burnout & Anti-Scope-Creep)
- **Mỗi ngày chỉ mở 1–2 đầu việc** trong Sprint hiện tại, làm xong check `[x]` rồi commit Git ngay.
- **Không nhảy cóc Sprint:** Đang ở Sprint 2 mà muốn thử prompt AI cho vui → Dừng lại, để đúng Sprint 4 mới làm.
- **Nếu kẹt > 2 giờ ở 1 bug nhỏ:** Ghi chú lại, đơn giản hóa cách làm thay vì sa đà tối ưu.
