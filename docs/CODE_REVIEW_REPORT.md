# Báo Cáo Đánh Giá Toàn Bộ Dự Án (Full Project Code Review)

**Ngày đánh giá:** `2026-12-14`  
**Phạm vi kiểm tra:**
- **Backend (`backend/`)**: Spring Boot 3.4.3 (Auth/Security, Config, Flyway Migrations, Order, Shipper, Incident, Tracking, Dashboard, Gemini AI, Error Handling).
- **Frontend (`frontend/`)**: React + TypeScript + Vite + Tailwind CSS (AuthContext, API client, Pages, Components, Services, Utils, State Machine).
- **Hạ tầng & Tài liệu**: `docker-compose.yml`, `.gitignore`, `.env.example`, `README.md`, `docs/SRS.md`, `docs/SPRINT_PLAN.md`, các báo cáo kiểm thử (`BACKEND_TEST_REPORT.md`, `FRONTEND_TEST_REPORT.md`, `QA_TEST_REPORT.md`).
- **Thay đổi chưa commit (`git status` / `git diff`)**: 14 file đã chỉnh sửa và 9 mục untracked trong working tree.

---

## 1. Tổng quan & Kết quả kiểm chứng (Verification Summary)

| Hạng mục | Kết quả | Chi tiết thực tế |
| :--- | :--- | :--- |
| **Backend Tests (`mvnw test`)** | **109 / 109 PASS** | 20 file test (`91` unit test + `18` `@WebMvcTest` slice test). Lưu ý: phải truyền `-javaagent` cho `byte-buddy-agent` vì `backend/pom.xml` chưa cấu hình sẵn cho Surefire (JDK mới cảnh báo / treo khi dynamic self-attach). |
| **Frontend Tests (`npm test`)** | **35 / 35 PASS** | 8 file test Vitest (`30` unit/service/component + `5` `QaUserJourneys`). **100% test chạy ở `demo` mode**, chưa có test cho luồng Axios live. |
| **Frontend Build (`npm run build`)** | **PASS** | `tsc -b && vite build` thành công, không lỗi TypeScript. Có cảnh báo bundle JS đơn lẻ `549.48 kB` (> 500 kB, chưa code-split). |
| **Working Tree (`git status`)** | **Chưa sẵn sàng commit** | Đang trộn lẫn **2 thay đổi độc lập**, dính thư mục `node_modules/` ở root chưa ignore, có **2 bug ngay trong code mới** và tài liệu test report đã bị lệch số liệu. |

---

## 2. Điểm mạnh kiến trúc (Strengths)

- **Cấu trúc module rõ ràng & kỷ luật JPA tốt**: Backend phân tách sạch theo domain (`auth`, `order`, `shipper`, `incident`, `tracking`, `dashboard`, `ai`), bật `ddl-auto: validate` và `open-in-view: false` (`application.yml:20-22`), dùng `TIMESTAMPTZ` khớp `java.time.Instant`, sử dụng `JOIN FETCH` hợp lý để tránh `LazyInitializationException` và N+1 ở màn hình chi tiết.
- **Không phát hiện SQL/JPQL Injection hoặc XSS sink**: `OrderRepositoryCustomImpl` và `IncidentRepositoryCustomImpl` xây dựng JPQL động hoàn toàn bằng mệnh đề tĩnh + named parameters; `ShipperService` dùng `JdbcTemplate` với `?` bind parameters; Frontend bật TypeScript `strict`, không dùng `any`, không có `dangerouslySetInnerHTML` hay `innerHTML`.
- **Đồng bộ State Machine 2 đầu**: `backend/.../OrderStateMachine.java` và `frontend/src/utils/orderStateMachine.ts` khớp nhau hoàn toàn trên 8 trạng thái, phân quyền `ADMIN`/`SHIPPER`, `canAssignShipper` và quy tắc 3 lần giao thất bại (`MAX_FAILED_ATTEMPTS_BEFORE_RETURN = 3`).
- **Xử lý lỗi & Auth nền tảng ổn**: `ApiResponse<T>` / `GlobalExceptionHandler` thống nhất cả MVC và Security filter; dùng `BCryptPasswordEncoder`; `AuthService.login` trả thông báo đồng nhất khi sai email/mật khẩu; các luồng đọc Redis (`TrackingCacheService`, `DashboardService`, `AiRedisService`) đều có graceful fallback khi Redis sập.
- **Vệ sinh `.env` tốt**: `.env` được liệt kê trong `.gitignore:2` và chưa từng bị commit vào lịch sử git.

---

## 3. Đánh giá Working Tree chưa commit (`git status`)

**Kết luận:** **CHƯA NÊN COMMIT NGAY.** Working tree hiện có 14 file tracked bị sửa (`+287 / -105` dòng) và 9 mục untracked, gộp chung 2 nhóm công việc không liên quan:

1. **Nhóm thay đổi A (Dynamic JPQL Repositories):** Thêm `OrderRepositoryCustom` / `OrderRepositoryCustomImpl`, `IncidentRepositoryCustom` / `IncidentRepositoryCustomImpl` để bỏ pattern `(:param IS NULL OR ...)` (tránh lỗi suy luận kiểu tham số null trên Hibernate 6 / PostgreSQL), kèm 6 unit test mới (`OrderRepositoryCustomImplTest`, `IncidentRepositoryCustomImplTest`).
2. **Nhóm thay đổi B (Reassign trên `ASSIGNED` + Area Match):** Cho phép Admin gán lại tài xế khi đơn đang ở trạng thái `ASSIGNED` (`OrderStateMachine`, `OrderService`, `orderStateMachine.ts`, `orderService.ts`, `OrderDetailDrawer.tsx`), bổ sung logic gợi ý/cảnh báo lệch khu vực (`shipperAreaMatch.ts`, `shipperAreaMatch.test.ts`, `QA-E2E-05`).

### Các điểm chặn trước khi commit (Commit Blockers)
- **Thư mục `node_modules/` ở root đang untracked**: `.gitignore:12` chỉ ignore `frontend/node_modules/`, nên `git add .` sẽ đẩy nhầm thư mục `node_modules/` ở root lên Git.
- **Bug logic trong file mới `frontend/src/utils/shipperAreaMatch.ts`**: Trả về `MISMATCH` sai với quận/huyện tên chữ có tiền tố (`"Quận Bình Thạnh"` vs `"Bình Thạnh"`).
- **Bug UI trong `frontend/src/components/orders/OrderDetailDrawer.tsx`**: Bị kẹt `selectedShipperId` nếu đơn `ASSIGNED`/`FAILED` từng gán cho shipper sau đó bị khóa (`isActive = false`).
- **Tài liệu báo cáo test trong cùng diff đã bị lỗi thời**: `docs/BACKEND_TEST_REPORT.md` và `docs/QA_TEST_REPORT.md` vừa được sửa nhưng vẫn ghi `85` BE unit / `103` BE / `138` tổng test, bỏ sót 4 file main và 6 test repository của Nhóm A (thực tế: `87` file main, `20` file test, `91` unit + `18` `@WebMvcTest` = `109` BE test, tổng `144` test).
- **OpenAPI summary & tên test cũ chưa cập nhật**: `OrderController.java:74` vẫn ghi `"PENDING or FAILED"`; `OrderServiceTest.java:177` vẫn giữ tên hàm `assignShipper_rejectsNonPendingAndNonFailedOrder`.
- **Cảnh báo CRLF/LF** trên 14 file sửa do chưa có `.gitattributes`.

> **Khuyến nghị:** Sau khi sửa các blocker trên, nên tách thành **2 commit sạch riêng biệt**: (1) Dynamic JPQL repositories và (2) Reassign `ASSIGNED` + Area Match.

---

## 4. Chi tiết các vấn đề theo mức độ nghiêm trọng

### 🔴 Critical (Cần xử lý trước khi deploy / merge)

#### C1. Public Tracking rò rỉ PII & ghi chú sự cố nội bộ + mã vận đơn dễ dò + quét toàn bảng DB
- **Vị trí:**
  - `backend/src/main/java/com/logistic/tracking/tracking/PublicTrackingService.java:59-79`
  - `backend/src/main/java/com/logistic/tracking/tracking/dto/PublicTrackingResponse.java:10-21`
  - `backend/src/main/java/com/logistic/tracking/incident/IncidentService.java:132-138`
  - `backend/src/main/java/com/logistic/tracking/tracking/TrackingMaskingUtils.java:13-27`
  - `backend/src/main/java/com/logistic/tracking/order/OrderService.java:35, 299-321`
  - `backend/src/main/java/com/logistic/tracking/tracking/PublicTrackingController.java:23-27`
  - `backend/src/main/java/com/logistic/tracking/order/OrderRepository.java:27-34` & `V1__init_schema.sql:26`
- **Rủi ro:**
  1. `IncidentService.createIncident` lưu nguyên văn `savedIncident.getDescription()` vào `OrderStatusHistory.note`, và `PublicTrackingService` trả toàn bộ `List<OrderStatusHistoryResponse>` ra API công khai `/api/public/track/{trackingCode}` — làm lộ ghi chú điều phối nội bộ, mô tả sự cố (thường chứa địa chỉ đầy đủ, SĐT, tranh chấp) và tên/vai trò nhân viên (`changedByName`, `changedByRole`).
  2. `PublicTrackingResponse` công khai tên đầy đủ `receiverName`, `itemDescription`, `codAmount`, và `shipperName` không cần xác thực; `TrackingMaskingUtils.maskPhoneNumber` vẫn để lộ 6/10 số (`090****567`), hoặc chỉ che 1 ký tự với chuỗi 7 ký tự.
  3. Mã `LOG-YYYYMMDD-XXXX` chỉ dùng 4 ký tự từ bảng 32 ký tự (`32^4 = 1.048.576` mã/ngày, ~20 bit entropy). Endpoint công khai không có rate limit (`SecurityConfig.java:99`), và query `WHERE UPPER(o.trackingCode) = UPPER(:trackingCode)` làm PostgreSQL **không dùng được B-tree unique index**, gây full-table scan mỗi khi trượt cache.
- **Cách khắc phục:**
  - Tạo DTO `PublicTrackingTimelineItem` riêng, loại bỏ `changedByName`, `changedByRole` và `note` nội bộ (ánh xạ sang mô tả thân thiện cho khách hàng).
  - Che `receiverName` (vd `N*** V** A`), thu hẹp số hiển thị ở SĐT, cân nhắc ẩn/che `codAmount` và `itemDescription` hoặc yêu cầu xác minh 4 số cuối SĐT.
  - Tăng hậu tố mã vận đơn lên tối thiểu 8–10 ký tự ngẫu nhiên, thêm rate limiting theo IP + negative cache ngắn hạn, và chuẩn hóa uppercase trong Java để query dùng `WHERE o.trackingCode = :trackingCode` tận dụng unique index.

#### C2. Tự động seed tài khoản Admin/Shipper mặc định ở mọi môi trường & JWT secret fallback công khai
- **Vị trí:** `backend/src/main/java/com/logistic/tracking/config/DataSeeder.java:14-58`, `backend/src/main/resources/application.yml:43-50`, `backend/src/main/java/com/logistic/tracking/auth/JwtService.java:24-30, 56-66`
- **Rủi ro:**
  - `application.yml:45` gán cứng `app.seed.enabled: true` và `DataSeeder` có `matchIfMissing = true` không giới hạn `@Profile`, nên bất kỳ môi trường staging/production nào cũng tự tạo `admin@logistic.local` / `Admin@123` và 2 tài khoản shipper với mật khẩu công khai trên repo.
  - `application.yml:49` fallback `JWT_SECRET` về chuỗi ví dụ `change-this-to-a-long-random-secret-at-least-32-chars` trùng với `.env.example:15`, cho phép kẻ tấn công tự ký JWT `ADMIN` nếu quên cấu hình env. Đồng thời `JwtService.normalizeSecretBytes()` tự hash SHA-256 secret ngắn thay vì fail-fast, vô hiệu hóa kiểm tra `WeakKeyException` của JJWT.
- **Cách khắc phục:**
  - Đổi `application.yml` thành `enabled: ${APP_SEED_ENABLED:false}`, đặt `matchIfMissing = false` và `@Profile({"local", "dev"})` cho `DataSeeder`.
  - Xóa default fallback của `app.jwt.secret` trong `application.yml` (đẩy sang `application-dev.yml`), xóa logic SHA-256 padding trong `JwtService.normalizeSecretBytes()`, và fail-fast lúc khởi động nếu secret trống, trùng placeholder hoặc `< 32` bytes.

#### C3. AI #2 (Tóm tắt sự cố) bỏ rơi toàn bộ bộ lọc khi chạy Live Backend
- **Vị trí:** `frontend/src/services/aiService.ts:313-345`, `frontend/src/pages/IncidentsPage.tsx:124-145`, `backend/src/main/java/com/logistic/tracking/ai/dto/SummarizeIncidentsRequest.java:10-20`
- **Rủi ro:** Trên `IncidentsPage`, Admin lọc bảng theo `statusFilter`, `severityFilter`, `typeFilter` rồi bấm "Tóm tắt sự cố bằng AI". Backend `SummarizeIncidentsRequest` hỗ trợ đầy đủ các filter này, nhưng `aiService.ts:332-337` ở chế độ live chỉ gửi `{ orderId: params.orderId || undefined }`. Kết quả là ở môi trường thật, AI luôn bỏ qua mọi filter và tóm tắt **toàn bộ sự cố trong DB** (trái ngược hoàn toàn với demo mode).
- **Cách khắc phục:** Mở rộng tham số `summarizeIncidents()` nhận `status`, `severity`, `incidentType`, `shipperId`, `fromDate`, `toDate`, `scopeLabel`, chuyển `'ALL'` thành `undefined` và truyền đầy đủ vào body `POST /api/ai/summarize-incidents`.

#### C4. Thiếu hoàn toàn kiểm thử tích hợp DB/JPA/Flyway thật (BE) và 0% kiểm thử Live Axios (FE)
- **Vị trí:** `backend/pom.xml:92-103`, `backend/src/test/java/com/logistic/tracking/integration/SecurityAndRbacApiIntegrationTest.java:53-98`, `backend/src/test/java/com/logistic/tracking/integration/OrderIncidentAiApiIntegrationTest.java:61-106`, `backend/src/test/java/com/logistic/tracking/order/OrderRepositoryCustomImplTest.java:25-85`, `backend/src/test/java/com/logistic/tracking/incident/IncidentRepositoryCustomImplTest.java:25-169`, `frontend/src/pages/__tests__/QaUserJourneys.test.tsx:10-33`
- **Rủi ro:**
  - `backend/pom.xml` không có H2 hay Testcontainers. Toàn bộ 18 "Integration Test" thực chất là `@WebMvcTest` mock tất cả 9 service qua `@MockitoBean`; 2 test cho custom repository mới cũng chỉ mock `EntityManager` và kiểm tra chuỗi JPQL. Do đó Hibernate 6 JPQL, mapping `JSONB` (`AiIncidentSummary`), Flyway `V1`/`V2`, SQL thuần trong `ShipperService` và `@Transactional` chưa hề được kiểm chứng qua test tự động.
  - Toàn bộ test FE đều ép `auth_mode = 'demo'`, nên bỏ sót hoàn toàn các lỗi ở chế độ live như C3 và param `shipperId` bị BE bỏ qua.
- **Cách khắc phục:** Bổ sung Testcontainers (PostgreSQL + Redis) cho lớp repository/migration/E2E BE, và bổ sung bộ test mock `apiClient` cho các service & luồng chính ở FE.

---

### 🟠 High (Bug chức năng, bảo mật, hiệu năng & sai lệch SRS)

#### H1. `shipperAreaMatch.ts` (code mới) báo sai `MISMATCH` cho quận/huyện tên chữ và số có `0` đầu
- **Vị trí:** `frontend/src/utils/shipperAreaMatch.ts:7-38, 44-64, 71-84, 99-120`, `frontend/src/utils/__tests__/shipperAreaMatch.test.ts:22-55`
- **Vấn đề:**
  1. `normalizeAreaText` chỉ chuẩn hóa quận số (`q.1 -> quan 1`) và `tp. thu duc`, **không lược tiền tố `quan`/`huyen`/`thi xa`** khỏi quận tên chữ. Khi `order.district = "Quận Bình Thạnh"` và `shipper.currentArea = "Bình Thạnh, TP.HCM"`, `normDistrict` là `"quan binh thanh"` còn token trích từ shipper là `"binh thanh"`, dẫn tới trả về **`MISMATCH`** thay vì **`DISTRICT_MATCH`** (lỗi tương tự với `"Huyện Nhà Bè"`, `"Quận Hoàn Kiếm"`, `"Quận Thanh Khê"`...).
  2. `tp.` chỉ được xử lý cho HCM, ĐN, Thủ Đức — không xử lý `"TP. Hà Nội"`, `"TP. Đà Nẵng"`, `"TP. Cần Thơ"`, `"TP. Hải Phòng"`.
  3. `/\bq\.?\s*(\d{1,2})\b/g` không bỏ số `0` ở đầu (`"Q01"` / `"Quận 01"` không khớp `"Quận 1"`).
  4. Bộ test mới chỉ kiểm tra quận số (`Quận 1`, `Quận 7`, `Quận 10`) nên lọt lỗi này.
- **Cách khắc phục:** Chuẩn hóa bỏ `quan`/`huyen`/`thi xa` khi không đi kèm chữ số, bỏ `tp`/`thanh pho` tổng quát trước tên thành phố, bỏ số `0` đầu ở quận số (`/\b(?:q\.?|quan)\s*0?(\d{1,2})\b/g`), và bổ sung unit test cho quận tên chữ + `TP.` + `Q01`.

#### H2. `OrderDetailDrawer.tsx` kẹt `selectedShipperId` khi shipper cũ đã bị khóa
- **Vị trí:** `frontend/src/components/orders/OrderDetailDrawer.tsx:113, 130-151, 167-190`
- **Vấn đề:** Khi mở đơn `ASSIGNED` hoặc `FAILED` mà shipper đang gán trước đó đã bị Admin khóa (`isActive = false`), line 113 gán `selectedShipperId(order.shipperId)`, line 136 lọc `<select>` chỉ còn `activeShippers`, còn line 141 chỉ tự chọn `activeShippers[0]` nếu `!order.shipperId`. Trình duyệt hiển thị option đầu tiên nhưng state React vẫn giữ ID shipper đã khóa → `selectedShipper` bị `null` (ẩn cảnh báo lệch khu vực) và bấm gán báo lỗi `"Vui lòng chọn tài xế để phân công."`.
- **Cách khắc phục:** Đối chiếu `order.shipperId` với `activeShippers`: nếu không nằm trong danh sách active thì tự gán về `activeShippers[0]?.id ?? ''`.

#### H3. Thư mục root `node_modules/` untracked và không được `.gitignore` che chắn
- **Vị trí:** `.gitignore:11-14`, `d:\FORCODE\logistic\node_modules\`
- **Vấn đề:** `.gitignore:12` chỉ ghi `frontend/node_modules/`, khiến thư mục `node_modules/` ở root (chứa `.vite`, `vitest`) hiện trạng thái untracked (`?? node_modules/`), dễ bị commit nhầm.
- **Cách khắc phục:** Đổi thành `node_modules/` trong `.gitignore` và xóa thư mục `node_modules/` dư thừa ở root.

#### H4. Tài khoản bị khóa vẫn dùng được JWT cũ tới 24h & Blacklist fail-open khi Redis lỗi
- **Vị trí:** `backend/src/main/java/com/logistic/tracking/auth/JwtAuthenticationFilter.java:57-88`, `backend/src/main/java/com/logistic/tracking/shipper/ShipperService.java:112-133`, `backend/src/main/java/com/logistic/tracking/auth/TokenBlacklistService.java:23-48`, `backend/src/main/java/com/logistic/tracking/auth/AuthController.java:41-46`
- **Vấn đề:**
  - `ShipperService.toggleActive` đặt `user.active = false` nhưng không thu hồi token đang chạy và `JwtAuthenticationFilter` không kiểm tra `isActive()` (các endpoint `/api/orders/**`, `/api/incidents/**` vẫn cho shipper bị khóa thao tác tới hết 24h TTL của JWT).
  - `TokenBlacklistService.isBlacklisted()` bắt mọi exception và trả `false` (fail-open), còn `blacklist()` nuốt lỗi ghi Redis trong khi `/api/auth/logout` vẫn trả `200 OK`. Token có `jti` rỗng/null cũng vượt qua kiểm tra blacklist.
- **Cách khắc phục:** Lưu mốc `revokedBefore` theo `userId` (hoặc kiểm tra `isActive` có cache ngắn + fallback DB), revoke ngay khi khóa tài khoản/đổi role; từ chối token thiếu `jti`; bổ sung bảng fallback DB hoặc trả lỗi `503` khi logout không ghi được revocation.

#### H5. `OrderService.transitionStatus` cho phép Admin chuyển `PENDING`/`FAILED` → `ASSIGNED` với `shipper_id = NULL`
- **Vị trí:** `backend/src/main/java/com/logistic/tracking/order/OrderStateMachine.java:29, 33, 43, 51`, `backend/src/main/java/com/logistic/tracking/order/OrderService.java:204-242`
- **Vấn đề:** `OrderStateMachine` cho phép `ADMIN` chuyển `(PENDING, ASSIGNED)` và `(FAILED, ASSIGNED)`, nhưng `OrderService.transitionStatus()` (`PATCH /api/orders/{id}/status`) không chặn `toStatus == OrderStatus.ASSIGNED`. Admin có thể chuyển đơn `PENDING` sang `ASSIGNED` mà `shipper_id` vẫn `NULL` hoặc kích hoạt lại shipper đã khóa ở đơn `FAILED`.
- **Cách khắc phục:** Chặn `request.toStatus() == OrderStatus.ASSIGNED` trong `OrderService.transitionStatus()` bằng HTTP `400`, hướng dẫn dùng `PATCH /api/orders/{id}/assign`.

#### H6. Thiếu Optimistic Locking (`@Version`) gây race condition khi điều phối và giao hàng
- **Vị trí:** `backend/src/main/java/com/logistic/tracking/order/Order.java:21-82`, `backend/src/main/java/com/logistic/tracking/incident/Incident.java:19-58`, `backend/src/main/java/com/logistic/tracking/shipper/Shipper.java:18-45`, `OrderService.java:130-242`
- **Vấn đề:** Không entity nào có `@Version`. Nếu Admin reassign đơn `ASSIGNED` từ Shipper A sang Shipper B đúng lúc Shipper A bấm `PICKED_UP`, hoặc shipper double-tap `FAILED` / gọi `createIncident(markOrderFailed=true)` đồng thời, ghi đè last-writer-wins sẽ làm sai trạng thái và sai bộ đếm `deliveryAttempts` (lệch luật 3-strike). Tương tự, `generateUniqueTrackingCode()` và `createShipper()` có race condition check-then-insert ném `DataIntegrityViolationException` thành 500.
- **Cách khắc phục:** Thêm cột `version BIGINT NOT NULL DEFAULT 0` (Flyway) + `@Version` cho `Order`, `Incident`, `Shipper`; map `ObjectOptimisticLockingFailureException` và `DataIntegrityViolationException` sang HTTP `409 CONFLICT` trong `GlobalExceptionHandler`.

#### H7. Giữ kết nối DB mở suốt thời gian gọi Gemini API trong `IncidentSummaryService`
- **Vị trí:** `backend/src/main/java/com/logistic/tracking/ai/IncidentSummaryService.java:74-174`, `backend/src/main/java/com/logistic/tracking/ai/GeminiClientService.java:47-50`
- **Vấn đề:** `@Transactional` bao trùm toàn bộ `summarizeIncidents()`, giữ một kết nối PostgreSQL từ HikariCP trong lúc chạy Redis I/O và tối đa 2 lần gọi Gemini HTTP (mỗi lần timeout connect 5s + read 20s = tối đa ~50s). Với pool mặc định 10 connection, chỉ 10 request song song là treo cạn DB pool toàn hệ thống.
- **Cách khắc phục:** Bỏ `@Transactional` khỏi `summarizeIncidents()`; đọc danh sách incident trong transaction read-only ngắn, gọi Redis & Gemini ngoài transaction, và chỉ mở write transaction ngắn khi lưu `AiIncidentSummary`.

#### H8. Prompt Injection, không giới hạn token & lỗi AI Rate Limiter trong `AiRedisService`
- **Vị trí:** `backend/src/main/java/com/logistic/tracking/ai/AiRedisService.java:65-89`, `OrderExtractionService.java:69-79`, `IncidentSummaryService.java:100-108, 252-272`, `GeminiClientService.java:80-85`, `IncidentRepositoryCustomImpl.java:58-88`
- **Vấn đề:**
  1. `INCR` (line 72) và `EXPIRE` (line 74) không atomic: nếu đứt kết nối giữa 2 lệnh ở lần gọi đầu tiên, key không có TTL (`-1`) và khóa user vĩnh viễn khi vượt ngưỡng. Nếu Redis sập thì rate limit bị bỏ qua hoàn toàn (fail-open), còn khi Redis sống lại trừ quota cả với request trúng cache (`getCached()`).
  2. `findForAiSummary` không có `setMaxResults`, `CreateIncidentRequest.description` và `SummarizeIncidentsRequest.scopeLabel` không có `@Size` tối đa, `GeminiClientService` không đặt `maxOutputTokens` → có thể nhồi toàn bộ incident DB vào 1 prompt.
  3. `rawMessage`, `description`, `scopeLabel` được nội suy thẳng vào prompt mà không escape delimiter (`"""`), tạo nguy cơ prompt injection (vd ép `codAmount: 0`).
- **Cách khắc phục:** Dùng Lua script atomic cho `INCR + EXPIRE`, kiểm tra `getCached()` trước khi tính rate limit, thêm in-memory fallback limiter khi Redis lỗi; giới hạn `setMaxResults` + `@Size` + `maxOutputTokens` và tách dữ liệu người dùng an toàn trong prompt.

#### H9. Timeout Axios 15s ngắn hơn timeout Gemini Backend (20s × 2 retry)
- **Vị trí:** `frontend/src/lib/api.ts:11-17`, `frontend/src/services/aiService.ts:13-19, 187-190, 332-337`, `backend/src/main/resources/application.yml:55`
- **Vấn đề:** `apiClient` cắt request sau `15000ms` trong khi Backend cấu hình `timeout-ms: 20000` và có thể retry parse 2 lần (~40s). Request AI chậm bị FE ngắt giữa chừng và hiện thông báo tiếng Anh `"timeout of 15000ms exceeded"` (vì `err.response` là `undefined`).
- **Cách khắc phục:** Đặt `{ timeout: 45000 }` riêng cho 2 endpoint AI và xử lý lỗi timeout/network sang tiếng Việt trong helper lỗi dùng chung.

#### H10. Tải toàn bộ dữ liệu vào RAM & thiếu phân trang / bộ lọc theo SRS (FR-C2, FR-D2, NFR #4)
- **Vị trí:** `backend/src/main/java/com/logistic/tracking/dashboard/DashboardService.java:90-91`, `OrderController.java:41-49`, `OrderService.java:65-88`, `IncidentController.java:40-58`, `ShipperService.java:45-55`, `frontend/src/services/orderService.ts:520`
- **Vấn đề:**
  - `DashboardService` kéo toàn bộ entity `Order` + `Incident` 30 ngày (kèm cả cột `TEXT` như `raw_message`, `description`) lên JVM heap chỉ để đếm/cộng tổng.
  - `GET /api/orders`, `GET /api/incidents`, `GET /api/shippers` chưa hỗ trợ `page`/`size` server-side; `OrderService.listOrders` truyền toàn bộ `orderIds` vào mệnh đề `IN` (sẽ lỗi nếu vượt giới hạn 65.535 bind params của PostgreSQL).
  - `OrderController.listOrders()` không nhận `shipperId` (dù `orderService.ts:520` có gửi lên) và không có lọc theo ngày; `IncidentController.listIncidents()` & `IncidentsPage.tsx` thiếu lọc `shipperId` và `fromDate`/`toDate` theo SRS.
- **Cách khắc phục:** Chuyển Dashboard sang query tổng hợp SQL/JPQL (`COUNT`, `SUM`, `AVG`, `GROUP BY`), bổ sung `Pageable` và đầy đủ filter query params theo SRS cho 3 endpoint danh sách.

#### H11. Lỗ hổng cấu hình hạ tầng, `/api/health`, Swagger, Login Brute-Force & Demo Mode trên Production
- **Vị trí:**
  - `backend/src/main/java/com/logistic/tracking/health/HealthController.java:23-60`
  - `backend/src/main/java/com/logistic/tracking/config/SecurityConfig.java:100-103`
  - `backend/src/main/java/com/logistic/tracking/auth/AuthController.java:30-33` & `LoginRequest.java:6-13`
  - `docker-compose.yml:6-33` & `application.yml:15-16, 31-41`
  - `frontend/src/pages/LoginPage.tsx:13-14, 57-63` & `AuthContext.tsx:25-40, 186-196` & `lib/api.ts:5-9, 20`
- **Vấn đề:**
  1. `/api/health` công khai trả raw `ex.getMessage()` (lộ host/port/db/user) và luôn trả HTTP `200 OK` kể cả khi DB/Redis `DOWN`.
  2. Swagger UI & OpenAPI spec mở `.permitAll()` vô điều kiện ở mọi môi trường.
  3. `POST /api/auth/login` không có rate limit / chống brute-force; `LoginRequest` thiếu `@Size` cho `email`/`password`.
  4. `docker-compose.yml` bind Postgres (`5432`) & Redis (`6379`) ra `0.0.0.0`, Redis không đặt `--requirepass` và `--maxmemory`, và `application.yml` không khai báo `spring.data.redis.password`.
  5. Frontend điền sẵn tài khoản mẫu (`Admin@123`, `Shipper@123`) và luôn bật nút + cơ chế `auth_mode = 'demo'` ngay cả trong bản build production; token lưu ở `localStorage` dễ bị đánh cắp nếu phát sinh XSS.
- **Cách khắc phục:** Trả HTTP `503` + thông điệp ẩn chi tiết khi `/api/health` lỗi; tắt Swagger & Demo Mode mặc định ngoài môi trường dev (`VITE_ENABLE_DEMO_MODE`, `SWAGGER_ENABLED`); thêm rate limit cho `/api/auth/login`; bind `127.0.0.1` + bật password Redis trên `docker-compose.yml`.

#### H12. Lỗi UX & gọi trùng request ở Header Search và `PublicTrackingPage`
- **Vị trí:** `frontend/src/components/Layout.tsx:84-96`, `frontend/src/pages/PublicTrackingPage.tsx:49-95`
- **Vấn đề:**
  - `handleHeaderSearchSubmit` trong `Layout.tsx` điều hướng sang `/orders` hoặc `/shippers` nhưng không gắn `?search=...` và xóa luôn ô nhập, trong khi các trang đích cũng không đọc query param từ URL (và tìm SĐT khách hàng bắt đầu bằng `0` với quyền Admin lại điều hướng nhầm sang `/shippers`).
  - `PublicTrackingPage.tsx` vừa gọi `setSearchParams({ code })` (kích hoạt `useEffect`) vừa gọi trực tiếp `performLookup(...)`, làm **bắn 2 request `GET /api/public/track/{code}` giống hệt nhau** mỗi lần tra cứu, đồng thời thiếu `AbortController` và không đồng bộ `codeInput` khi bấm Back/Forward.
- **Cách khắc phục:** Gắn `?search=` khi submit search ở `Layout.tsx` và đồng bộ `useSearchParams()` ở trang danh sách; ở `PublicTrackingPage.tsx` lấy `searchParams` làm nguồn sự thật duy nhất và dùng `AbortController`.

---

### 🟡 Medium (Nên khắc phục trong đợt cải tiến tiếp theo)

#### Backend, DB & AI Medium
1. **JWT parsing ném `NullPointerException` (HTTP 500)** (`JwtAuthenticationFilter.java:57-90`, `JwtService.java:24-54`): Nếu token thiếu claim `sub`, `role`, hoặc `exp`, filter văng `NPE` thay vì `401`. Cần kiểm tra đủ claims + `iss` trong `JwtService.parseToken()` và kiểm tra `expirationMs > 0` lúc khởi động.
2. **`GlobalExceptionHandler` trả `500` cho nhiều lỗi `400`/`405`/`409` & ghi đè lỗi validation** (`GlobalExceptionHandler.java:18-62`): Chưa xử lý `HttpMessageNotReadableException`, `MethodArgumentTypeMismatchException`, `MissingServletRequestParameterException`, `HttpRequestMethodNotSupportedException`, `DataIntegrityViolationException`; `fieldErrors.put(...)` ghi đè nếu 1 field có nhiều lỗi.
3. **Lỗ hổng DB Schema, Index & Fetch** (`V1__init_schema.sql`, `UserRepository.java:10-12`, `Shipper.java:26-28`):
   - `users.email` unique phân biệt hoa/thường nhưng query dùng `LOWER(email)` (không tận dụng index, có nguy cơ trùng `A@x.com` và `a@x.com`).
   - Thiếu `CHECK (cod_amount >= 0)` và `CHECK` trên `order_status_history.from_status`/`to_status`.
   - Thiếu index FK (`orders.created_by`, `order_status_history.changed_by`, `incidents.reported_by`, `ai_incident_summaries.created_by`) và index sắp xếp (`incidents(created_at DESC)`, `order_status_history(created_at DESC)`, `orders(shipper_id, status, updated_at DESC)`).
   - `Shipper.user` đặt `FetchType.EAGER` dễ phát sinh select thừa khi load lazy từ `Order.shipper`.
4. **`SecurityConfig` chặn `/error` dispatch & bật `allowCredentials(true)` thừa** (`SecurityConfig.java:53-68, 96-106`): Lỗi servlet chuyển tới `/error` bị biến thành `401`; `setAllowCredentials(true)` không cần thiết với Stateless Bearer JWT và sẽ crash nếu `CORS_ALLOWED_ORIGINS=*`.
5. **Thiếu `Dockerfile` và tách cấu hình `dev` vs `prod`** (`docker-compose.yml`, `application.yml`): Không có Dockerfile cho BE/FE, thiếu `server.shutdown: graceful` và cấu hình HikariCP timeout/pool.
6. **Cache invalidation trước khi DB commit & giữ DB connection khi trúng cache** (`OrderService.java:200,240`, `IncidentService.java:139`, `ShipperService.java:89-110`, `PublicTrackingService.java:36-50`, `DashboardService.java:77-85`): `trackingCacheService.evict()` chạy *trong* `@Transactional` trước commit (race condition đọc dữ liệu cũ vào cache); `updateShipper` đổi tên shipper không xóa tracking cache; `@Transactional(readOnly = true)` bao bọc cả bước đọc/ghi Redis khiến mỗi cache hit vẫn mượn 1 JDBC connection.
7. **Bất nhất vòng đời Shipper & Incident** (`OrderService.java:170-176`, `ShipperService.java:88-133`, `IncidentService.java:95-169`): Gán được đơn cho shipper `OFFLINE`; sửa được trạng thái shipper đã khóa sang `AVAILABLE`/`BUSY`; khóa được shipper khi vẫn còn đơn đang giao; báo được sự cố trên đơn `DELIVERED`/`CANCELLED` và bỏ qua im lặng `markOrderFailed=true` khi không chuyển trạng thái được; cho mở lại sự cố `RESOLVED -> OPEN` mà không xóa `resolutionNote` cũ.
8. **AI DTO & HTTP Resilience** (`ExtractedOrderResponse.java`, `IncidentCauseGroup.java`, `IncidentCriticalCase.java`, `OrderExtractionService.java`, `IncidentSummaryService.java`, `GeminiClientService.java`): Thiếu `@JsonIgnoreProperties(ignoreUnknown = true)`; nuốt `JsonProcessingException` không log; chưa chuẩn hóa/cắt độ dài/định dạng SĐT & kiểm tra `confidence` so với `missingFields`; `topCauses[].count` lấy từ LLM thay vì đếm deterministically trong Java; bỏ qua `finishReason` và chưa retry backoff `429`/`503`.
9. **Thiếu Validation DTO (`@Digits`, `@Size`, `@Valid`)** (`CreateOrderRequest.java`, `CreateShipperRequest.java`, `CreateIncidentRequest.java`, `AiController.java:54`): `codAmount` thiếu `@Digits(integer=10, fraction=2)` (tràn số sẽ lỗi DB `500`), nhiều trường text thiếu `@Size` max, `AiController.summarizeIncidents` thiếu `@Valid`.
10. **Sai lệch chỉ số Dashboard** (`DashboardService.java:92, 127-132, 171-174, 207-208, 264`, `AdminDashboardPage.tsx:202-565`): Gộp `CANCELLED` vào `failedOrders` làm sai `successRate` và lệch với `failedPoints` sparkline (không đếm `CANCELLED`); gộp `FAILED` vào đơn hoàn tất; lấy cả incident `RESOLVED` vào danh sách "cần xử lý"; và FE chưa render `statusDistribution` theo SRS FR-H2.

#### Frontend Medium
11. **Lỗi vòng đời Auth & Redirect** (`AuthContext.tsx:50-58, 125-128`, `lib/api.ts:27-44`, `LoginPage.tsx:20-32`, `ProtectedRoute.tsx:25-28`): `bootstrapSession` xóa mất session khi lỗi mạng/503 tạm thời; interceptor 401 không kiểm tra token hiện tại (có thể xóa phiên vừa đăng nhập lại) và không loại trừ `/auth/logout`; `LoginPage` không kiểm tra `!loading` trước khi redirect; `auth_user` hỏng `role` gây vòng lặp redirect vô hạn tại `ProtectedRoute`; thiếu đồng bộ logout đa tab qua sự kiện `storage`.
12. **Thiếu `AbortController` / chống race condition ở các trang tải dữ liệu** (`AdminDashboardPage.tsx`, `OrdersPage.tsx`, `ShipperOrdersPage.tsx`, `ShippersPage.tsx`, `IncidentsPage.tsx`, `HealthPage.tsx`): Đổi nhanh tab `TODAY` ↔ `MONTH` trên Dashboard có thể bị response cũ ghi đè lên UI mới.
13. **Lỗi tương tác ở `OrderDetailDrawer` & `ReportIncidentModal`** (`OrderDetailDrawer.tsx:128, 151, 153-162, 236-247`): Bấm `Escape` khi mở `ReportIncidentModal` đóng cả modal lẫn drawer; nếu `createIncident` thành công nhưng `getOrderById` lỗi thì modal không đóng và cho bấm gửi trùng sự cố; `useEffect([order])` phụ thuộc cả object `order` gây refetch/reset summary thừa.
14. **Nuốt lỗi mutation & banner lỗi bị che** (`ShipperOrdersPage.tsx:154-156`, `ShipperFailReasonModal.tsx:63-71`, `ShipperDetailDrawer.tsx:80-88`, `ShippersPage.tsx:124-133`, `IncidentsPage.tsx:104-122, 468`): Lỗi đổi trạng thái thất bại ở `ShipperOrdersPage` bị nuốt làm `ShipperFailReasonModal` tự đóng mất lý do đã nhập; `ShipperDetailDrawer` & `IncidentsPage` modal xử lý sự cố thiếu catch/error state cục bộ (banner lỗi của `IncidentsPage` bị lớp phủ modal che khuất).
15. **Lệch kiểu dữ liệu & hợp đồng API với Backend** (`orderService.ts:482-488, 520, 763-789`, `types/*.ts`, `ShippersPage.tsx:84`, `OrderDetailDrawer.tsx:710`): Cả 4 bản `extractErrorMessage` bỏ qua `error.details` (chi tiết từng field lỗi validation từ BE); `changedByRole`/`reportedByRole`/`Shipper.phone` có thể `null` ở BE nhưng TS khai báo non-null (lỗi `.toLowerCase()` khi `phone` null); `listMyOrders` live mode chưa sort theo `SHIPPER_STATUS_PRIORITY` như demo mode.
16. **Regex tiếng Việt trong Demo AI làm hỏng chữ hoa có dấu** (`aiService.ts:112`): `/\b\w/g` biến `"tuấn"` → `"TuấN"`, `"đạt"` → `"đạT"`.

#### Testing & Documentation Medium
17. **Báo cáo test sai lệch số liệu với codebase** (`docs/BACKEND_TEST_REPORT.md`, `docs/QA_TEST_REPORT.md`, `docs/FRONTEND_TEST_REPORT.md`): Ghi `103` BE / `138` tổng test (thực tế: `109` BE + `35` FE = `144`), ghi `FRONTEND_TEST_REPORT` là `5 file / 23 test` (thực tế `8 file / 35 test`), ghi `AuthServiceTest` có test `getCurrentUser` nhưng thực tế không có, và ghi `0 em-dash` dù `orderService.ts:711` & `ShipperOrdersPage.tsx:474` có dùng `—`.
18. **`AiScenariosUnitTest.java` assert lại JSON đã mock sẵn** (`AiScenariosUnitTest.java:105-251, 424-450`): Stub Gemini trả sẵn tiếng Việt chuẩn rồi assert đúng chuỗi đó, chưa kiểm chứng được thực tế parsing/prompt-injection.
19. **Thiếu test RBAC & service coverage**: `SecurityAndRbacApiIntegrationTest` thiếu test `SHIPPER -> 403` cho `/api/shippers/**` và `/api/ai/summarize-incidents`, `/api/ai/summaries`; `OrderServiceTest` chưa test nhánh non-ADMIN reassign trên `ASSIGNED`; `ShipperServiceTest` chưa test `listShippers` và `getAssignedOrders`.
20. **Thiếu Jakarta Bean Validation trên AI DTO theo SRS FR-F3** (`ExtractedOrderResponse.java`, `IncidentSummaryPayload.java`, `docs/SRS.md:133, 274`).

---

### 🟢 Low (Tối ưu chất lượng mã, UX & DX)

- **Maven Surefire / Mockito Agent (`backend/pom.xml:105-112`)**: Cấu hình `argLine` với `byte-buddy-agent` cho `maven-surefire-plugin` để chạy `./mvnw test` sạch sẽ không cần truyền tay `-DargLine`.
- **Tối ưu JPA & SQL nhỏ**: Bỏ `this.id = UUID.randomUUID()` khỏi constructor `OrderStatusHistory.java:51-59` (tránh `em.merge()` thừa 1 câu `SELECT` trước mỗi `INSERT`); chuyển `Shipper.user` sang `FetchType.LAZY`; escape `%`/`_` trong `LIKE`; thêm `@PreAuthorize` ở tầng service (defense-in-depth); gọi `saveAndFlush` trong `OrderService` để DTO trả về luôn có `updatedAt` mới nhất; cân bằng thời gian login tránh side-channel dò email; tối ưu câu `UPDATE` backfill trong `V2__add_delivery_attempts.sql`; dùng `INSERT ... ON CONFLICT DO NOTHING` trong `DataSeeder`.
- **Dọn dẹp & tối ưu Frontend**: Xóa `frontend/src/pages/PlaceholderPage.tsx` (dead code); bỏ nhánh unreachable trong `OrderDetailDrawer.tsx:513-518`; gộp các helper trùng lặp (`extractErrorMessage`, `formatCurrencyVnd`, `formatDateTime`, `isDemoMode`, `ORDER_STATUS_LABELS`); tách nhỏ `OrderDetailDrawer.tsx` (728 dòng); lazy-load route & tách dữ liệu demo để giảm bundle JS (`549.48 kB`).
- **Hoàn thiện UX & Accessibility (a11y)**: Thêm phân trang có ellipsis ở `OrdersPage` và phân trang cho `ShippersPage`/`IncidentsPage`; sửa bug chia `% 0` nếu `trendSlides` rỗng và empty-state trên `AdminDashboardPage`; giới hạn `/health` chỉ cho `ADMIN` và ẩn lệnh CLI dev trên UI; `.trim()` dữ liệu form khi submit; bổ sung focus-trap cho modal/drawer, `role="status"`/`role="alert"` cho thông báo, và lọc ký tự không hợp lệ trong `tel:` link.
- **Đồng bộ tài liệu & Git DX**: Cập nhật `README.md` (thêm `QA_TEST_REPORT.md`, nhắc `V2__add_delivery_attempts.sql`), cập nhật `docs/SRS.md` & `docs/SPRINT_PLAN.md` theo các tính năng đã làm (`V2`, 3-strike, reassign `ASSIGNED`, `gemini-3.5-flash-lite`, key `ai:extract:v2:`), sửa Swagger summary `OrderController.java:74`, và thêm `.gitattributes` để chuẩn hóa LF/CRLF.

---

## 5. Bảng đối chiếu SRS & Tài liệu (SRS Compliance & Doc Drift)

| Hạng mục | Yêu cầu SRS (`docs/SRS.md`) | Hiện trạng Code | Trạng thái |
| :--- | :--- | :--- | :--- |
| **FR-C2 & NFR #4 (Orders)** | Phân trang server (`page`, `size`), lọc `status`, `shipper_id`, ngày | BE trả list không phân trang, chỉ nhận `status` & `search`; bỏ qua `shipperId` FE gửi lên; chưa có lọc ngày | **Lệch / Thiếu** |
| **FR-D2 & NFR #4 (Incidents)** | Phân trang server, lọc `status`, `severity`, `incident_type`, ngày, shipper | BE trả list không phân trang; thiếu `shipperId` và `fromDate`/`toDate` ở cả Controller và `IncidentsPage` | **Lệch / Thiếu** |
| **FR-G1 / G2 (AI #2 Summary)** | Tóm tắt theo đơn hoặc theo filter / ngày / shipper | BE có hỗ trợ, nhưng FE live mode chỉ gửi `orderId` và bỏ hết filter | **Lỗi ở Live Mode** |
| **FR-H1 / H2 (Dashboard)** | KPI + biểu đồ/bảng phân bổ trạng thái + 5 sự cố mới cần xử lý | BE có `statusDistribution` nhưng FE chưa render; top 5 sự cố chưa lọc bỏ `RESOLVED` | **Chưa đầy đủ** |
| **FR-F3 (AI JSON Validation)** | Validate output LLM bằng DTO + `@Valid` Jakarta Bean Validation | Chưa dùng `@Valid` / annotation trên AI DTO, mới normalize thủ công | **Một phần** |
| **FR-B2 & NFR #4 (Shippers)** | Danh sách có phân trang, tìm kiếm, lọc trạng thái | `ShipperController` load toàn bộ bảng vào RAM, lọc trong Java | **Một phần** |
| **Nghiệp vụ mở rộng & Model** | SRS ghi `gemini-2.5-flash`, `ai:extract:{sha256}`, chưa có `V2` / 3-strike / reassign `ASSIGNED` | Code đang dùng `gemini-3.5-flash-lite`, `ai:extract:v2:`, đã có `V2`, 3-strike, reassign `ASSIGNED` & Area Match | **Tài liệu lỗi thời** |

---

## 6. Lộ trình khắc phục đề xuất (Prioritized Action Roadmap)

### Giai đoạn 1 — Làm sạch Working Tree trước khi commit
1. Sửa bug quận tên chữ / `TP.` / `Q01` trong `frontend/src/utils/shipperAreaMatch.ts` và bổ sung test case vào `shipperAreaMatch.test.ts`.
2. Sửa lỗi kẹt `selectedShipperId` với shipper đã khóa + lỗi `Escape` lồng nhau trong `OrderDetailDrawer.tsx`.
3. Cập nhật `.gitignore` thành `node_modules/`, xóa thư mục `node_modules/` ở root.
4. Cập nhật OpenAPI summary ở `OrderController.java:74`, tên hàm test ở `OrderServiceTest.java:177`, và đồng bộ lại số liệu trong `docs/*_REPORT.md`.
5. Chia làm **2 commit độc lập**: Commit 1 (Dynamic JPQL Repositories + tests) và Commit 2 (Reassign `ASSIGNED` + Area Match).

### Giai đoạn 2 — Vá các lỗi Critical & High (Bảo mật, Live Bugs & Concurrency)
1. **Bảo mật & Auth:** Tách `application-dev.yml` (tắt `DataSeeder` và Swagger mặc định ở production, bỏ fallback JWT secret và bỏ padding SHA-256), kiểm tra `user.isActive()` / revoke token khi khóa user, thêm rate limit cho `/api/auth/login`, chuẩn hóa `/api/health` (HTTP `503` + ẩn raw exception), siết `docker-compose.yml` (`127.0.0.1` + Redis password), và khóa Demo Mode trên FE bằng env flag.
2. **Public Tracking:** Ẩn `changedBy*` và ghi chú sự cố nội bộ qua DTO công khai riêng, tăng độ che PII, tăng độ dài mã vận đơn, thêm rate limit, và bỏ `UPPER(...)` trong query để ăn unique index.
3. **Live AI & Concurrency:** Sửa `aiService.ts` gửi đủ filter + tăng timeout lên `45s`; chặn `PATCH /status -> ASSIGNED`; bổ sung `@Version` optimistic locking; tách `@Transactional` khỏi lời gọi Gemini HTTP; chuyển AI rate limiter sang atomic Lua + check cache trước; giới hạn prompt + `maxOutputTokens` + chống prompt injection.
4. **FE UX Bugs:** Sửa thanh tìm kiếm ở `Layout.tsx` truyền `?search=` và sửa `PublicTrackingPage.tsx` tránh bắn 2 request trùng nhau.

### Giai đoạn 3 — Nâng cấp chuẩn SRS, Hiệu năng & Kiểm thử thực tế
1. Bổ sung phân trang server-side (`page`/`size`) và bộ lọc `shipperId`/`fromDate`/`toDate` cho `/api/orders`, `/api/incidents`, `/api/shippers`.
2. Chuyển `DashboardService` sang query tổng hợp SQL/JPQL, sửa nhất quán KPI `CANCELLED`/`RESOLVED`, và hiển thị `statusDistribution` trên `AdminDashboardPage`.
3. Tạo Flyway migration `V3` bổ sung `version`, unique index `LOWER(email)`, `CHECK` constraints và các index cho truy vấn nóng.
4. Bổ sung Testcontainers (PostgreSQL + Redis) cho Backend và test live-mode Axios cho Frontend; cấu hình Surefire `byte-buddy-agent` và code-splitting cho Vite bundle.
