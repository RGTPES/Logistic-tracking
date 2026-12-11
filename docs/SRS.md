# TÀI LIỆU ĐẶC TẢ YÊU CẦU PHẦN MỀM (SRS)
## Đề tài 15: Hệ thống Theo dõi Đơn Giao Hàng (Logistics Delivery Tracking + AI)

> **Nguồn đề tài:** Đề số 15 — Domain: Logistics  
> **Nghiệp vụ chính:** Đơn hàng, Shipper, Trạng thái, Sự cố  
> **Tính năng AI:** Trích xuất địa chỉ & thông tin người nhận từ tin nhắn tự do; Tóm tắt sự cố giao hàng  
> **Kỹ thuật AI:** LLM + Structured JSON  
> **Tech Stack đã chốt:** React (Vite + TypeScript + Tailwind CSS) + Spring Boot 3 (Java 17) + PostgreSQL 16 + Redis 7 + Google Gemini API (`gemini-2.5-flash`)  
> **Quy mô phát triển:** 1 lập trình viên (Solo Developer — Project môn học)

---

## 1. Giới thiệu tổng quan

### 1.1. Mục đích
Xây dựng hệ thống web quản lý và theo dõi vòng đời đơn giao hàng từ lúc tiếp nhận, phân công shipper, cập nhật tiến trình giao hàng đến xử lý sự cố phát sinh. Hệ thống tích hợp **LLM + Structured JSON** nhằm giải quyết hai điểm nghẽn thực tế trong vận hành logistics nhỏ và vừa:
1. **Nhập liệu đơn hàng thủ công tốn thời gian** từ tin nhắn tự do của khách/chủ shop (Zalo, Messenger, SMS).
2. **Tổng hợp và đánh giá sự cố giao hàng chậm**, khó nắm nhanh nguyên nhân chính để điều phối xử lý.

### 1.2. Phạm vi sản phẩm (Scope)
#### Trong phạm vi (In-Scope)
- Xác thực & phân quyền 2 vai trò nội bộ: **Admin/Điều phối viên (`ADMIN`)** và **Tài xế giao hàng (`SHIPPER`)**.
- Tra cứu vận đơn công khai (**Public Tracking**) theo mã vận đơn không cần đăng nhập.
- Quản lý danh sách Shipper và trạng thái sẵn sàng.
- Quản lý Đơn hàng, phân công Shipper và luồng chuyển trạng thái chặt chẽ có lưu lịch sử (Timeline).
- Ghi nhận, theo dõi và xử lý Sự cố giao hàng.
- **AI #1:** Trích xuất thông tin người nhận, địa chỉ, hàng hóa, tiền COD từ tin nhắn tự do ra JSON chuẩn và điền sẵn vào form tạo đơn.
- **AI #2:** Tóm tắt danh sách sự cố giao hàng (theo đơn hoặc theo khoảng thời gian) ra JSON chuẩn gồm tóm tắt, phân nhóm nguyên nhân và hành động đề xuất.
- Dashboard thống kê cơ bản (số đơn theo trạng thái, tỷ lệ thành công, số sự cố đang mở).

#### Ngoài phạm vi (Out-of-Scope — Tránh lan man)
- ❌ Định vị GPS thời gian thực (Real-time map tracking) & tối ưu lộ trình (Route Optimization).
- ❌ Thanh toán trực tuyến (VNPay/MoMo) hoặc đối soát kế toán COD phức tạp.
- ❌ Ứng dụng mobile native (Android/iOS) — chỉ dùng Web Responsive (mobile-friendly cho Shipper).
- ❌ Thông báo SMS/Zalo OA thật (chỉ dùng trạng thái/thông báo trong ứng dụng).

---

## 2. Tác nhân hệ thống (Actors)

| Actor | Mô tả | Quyền hạn chính |
| :--- | :--- | :--- |
| **Admin (Điều phối viên)** | Người vận hành trung tâm giao nhận | Toàn quyền quản lý Shipper, Đơn hàng, Phân công, Xử lý Sự cố, dùng AI #1 & AI #2, xem Dashboard |
| **Shipper (Tài xế)** | Nhân viên trực tiếp đi giao hàng | Xem các đơn được gán cho mình, cập nhật trạng thái giao hàng, tạo báo cáo sự cố cho đơn của mình |
| **Customer (Khách hàng)** | Người nhận/gửi hàng (không cần đăng nhập) | Nhập mã vận đơn (`tracking_code`) để xem trạng thái hiện tại và lịch sử vận chuyển |

---

## 3. Yêu cầu chức năng (Functional Requirements)

### Module A: Xác thực & Phân quyền (Auth)
- **FR-A1:** Đăng nhập bằng email và mật khẩu (trả về JWT/Session).
- **FR-A2:** Đăng xuất và kiểm tra phiên đăng nhập hiện tại (`/auth/me`).
- **FR-A3:** Phân quyền chặt chẽ ở cả API (middleware/guard) và giao diện:
  - `SHIPPER` chỉ được xem và thao tác trên các đơn hàng có `shipper_id` thuộc về mình.
  - `ADMIN` truy cập toàn bộ chức năng quản trị.

### Module B: Quản lý Shipper
- **FR-B1:** Admin tạo mới tài khoản Shipper (tên, email, mật khẩu, SĐT, loại xe, biển số, khu vực phụ trách).
- **FR-B2:** Admin xem danh sách Shipper, tìm kiếm theo tên/SĐT/khu vực, lọc theo trạng thái (`AVAILABLE`, `BUSY`, `OFFLINE`).
- **FR-B3:** Admin cập nhật thông tin Shipper hoặc khóa/mở khóa tài khoản (`is_active`).
- **FR-B4:** Xem danh sách đơn hàng hiện tại đang được gán cho từng Shipper.

### Module C: Quản lý Đơn hàng & Luồng Trạng thái (Core Logistics)
- **FR-C1 (Tạo đơn):** Admin tạo đơn hàng mới (thủ công hoặc từ dữ liệu AI trích xuất). Hệ thống tự sinh mã vận đơn duy nhất (VD: `LOG-20261209-XXXX`) và đặt trạng thái ban đầu là `PENDING`.
- **FR-C2 (Danh sách & Tìm kiếm):** Xem danh sách đơn hàng có phân trang, tìm kiếm theo mã vận đơn/tên/SĐT người nhận, lọc theo trạng thái, lọc theo Shipper, lọc theo ngày tạo.
- **FR-C3 (Chi tiết đơn):** Hiển thị đầy đủ thông tin người nhận, địa chỉ, mô tả hàng, tiền COD, ghi chú giao hàng, Shipper phụ trách, timeline lịch sử trạng thái và các sự cố liên quan.
- **FR-C4 (Phân công Shipper):** Admin gán Shipper (đang `AVAILABLE` hoặc đang hoạt động) cho đơn ở trạng thái `PENDING` hoặc `FAILED` (giao lại) → chuyển trạng thái đơn sang `ASSIGNED`.
- **FR-C5 (Chuyển trạng thái & State Machine):** Hệ thống chỉ cho phép các bước chuyển trạng thái hợp lệ sau đây:

| Trạng thái hiện tại | Trạng thái đích hợp lệ | Ai được thực hiện |
| :--- | :--- | :--- |
| `PENDING` | `ASSIGNED`, `CANCELLED` | `ADMIN` |
| `ASSIGNED` | `PICKED_UP`, `CANCELLED` | `SHIPPER` (`PICKED_UP`), `ADMIN` (cả 2) |
| `PICKED_UP` | `IN_TRANSIT`, `FAILED` | `SHIPPER`, `ADMIN` |
| `IN_TRANSIT` | `DELIVERED`, `FAILED` | `SHIPPER`, `ADMIN` |
| `FAILED` | `ASSIGNED` (giao lại), `RETURNED` (hoàn hàng) | `ADMIN` |
| `DELIVERED`, `RETURNED`, `CANCELLED` | *(Trạng thái kết thúc — không chuyển tiếp)* | — |

- **FR-C6 (Lịch sử trạng thái):** Mỗi lần tạo đơn hoặc đổi trạng thái, hệ thống tự động ghi 1 bản ghi vào bảng `order_status_history` (trạng thái cũ, trạng thái mới, ghi chú, người thực hiện, thời gian).

```mermaid
stateDiagram-v2
    [*] --> PENDING
    PENDING --> ASSIGNED : Admin phân công
    PENDING --> CANCELLED : Admin hủy
    ASSIGNED --> PICKED_UP : Shipper lấy hàng
    ASSIGNED --> CANCELLED : Admin hủy
    PICKED_UP --> IN_TRANSIT : Bắt đầu giao
    PICKED_UP --> FAILED : Sự cố khi lấy/vận chuyển
    IN_TRANSIT --> DELIVERED : Giao thành công
    IN_TRANSIT --> FAILED : Giao thất bại / Sự cố
    FAILED --> ASSIGNED : Admin phân công giao lại
    FAILED --> RETURNED : Admin xác nhận hoàn hàng
    DELIVERED --> [*]
    RETURNED --> [*]
    CANCELLED --> [*]
```

### Module D: Quản lý Sự cố giao hàng (Incidents)
- **FR-D1 (Báo cáo sự cố):** Shipper (trên đơn của mình) hoặc Admin tạo báo cáo sự cố gắn với `order_id`, gồm:
  - Loại sự cố (`WRONG_ADDRESS`, `CUSTOMER_UNREACHABLE`, `DAMAGED_GOODS`, `VEHICLE_ISSUE`, `WEATHER_TRAFFIC`, `OTHER`).
  - Mức độ (`LOW`, `MEDIUM`, `HIGH`).
  - Mô tả chi tiết sự cố.
  - Tùy chọn: Đồng thời đánh dấu trạng thái đơn sang `FAILED` nếu sự cố làm gián đoạn giao hàng.
- **FR-D2 (Danh sách & Lọc sự cố):** Admin xem toàn bộ sự cố, lọc theo trạng thái (`OPEN`, `IN_PROGRESS`, `RESOLVED`), mức độ, loại sự cố, khoảng thời gian, hoặc Shipper.
- **FR-D3 (Xử lý sự cố):** Admin cập nhật trạng thái sự cố (`OPEN` → `IN_PROGRESS` → `RESOLVED`) kèm ghi chú hướng xử lý (`resolution_note`) và tự động ghi nhận `resolved_at`.

### Module E: Tra cứu Vận đơn Công khai (Public Tracking)
- **FR-E1:** Trang công khai `/track` cho phép nhập `tracking_code` (không cần đăng nhập).
- **FR-E2:** Hiển thị trạng thái hiện tại, thời gian cập nhật gần nhất, và timeline các mốc lịch sử trạng thái.
- **FR-E3 (Bảo mật dữ liệu):** Che một phần thông tin cá nhân trên trang công khai (VD: SĐT chỉ hiện `090****567`, chỉ hiện Quận/Thành phố thay vì số nhà đầy đủ).

### Module F: Tính năng AI #1 — Trích xuất thông tin đơn hàng từ tin nhắn tự do
- **FR-F1 (Đầu vào):** Admin dán đoạn tin nhắn tự do (VD: *"Gửi cho chị Lan 0912345678, 45 Lê Lợi Q1 HCM, 3 hộp bánh trung thu, thu hộ 450k, giao sau 5h chiều"*).
- **FR-F2 (Xử lý LLM + JSON):** Backend gọi LLM với System Prompt và JSON Schema cố định, yêu cầu trả về JSON hợp lệ theo cấu trúc:
  ```json
  {
    "receiver_name": "Chị Lan",
    "receiver_phone": "0912345678",
    "receiver_address": "45 Lê Lợi",
    "ward": null,
    "district": "Quận 1",
    "city": "TP. Hồ Chí Minh",
    "item_description": "3 hộp bánh trung thu",
    "cod_amount": 450000,
    "delivery_note": "Giao sau 5h chiều",
    "missing_fields": ["ward"],
    "confidence": "HIGH"
  }
  ```
- **FR-F3 (Kiểm chứng & Human-in-the-loop):**
  - Backend validate JSON output bằng DTO + Jakarta Bean Validation (`@Valid`) kết hợp Jackson strict mapping. Nếu LLM trả sai định dạng, tự retry 1 lần hoặc báo lỗi thân thiện để người dùng nhập tay.
  - Frontend tự động điền các trường vào Form tạo đơn, **đánh dấu cảnh báo** những trường nằm trong `missing_fields` hoặc có `confidence: "LOW"`.
  - **Không bao giờ tự động lưu vào DB** khi chưa có xác nhận bấm "Lưu đơn" từ Admin.

### Module G: Tính năng AI #2 — Tóm tắt sự cố giao hàng
- **FR-G1 (Phạm vi tóm tắt):** Admin có thể yêu cầu AI tóm tắt sự cố theo 2 chế độ:
  1. **Theo 1 đơn hàng cụ thể:** Tóm tắt toàn bộ chuỗi sự cố của đơn đó.
  2. **Theo khoảng thời gian / bộ lọc** (VD: hôm nay, 7 ngày qua, hoặc theo 1 Shipper): Tổng hợp tình hình sự cố vận hành.
- **FR-G2 (Xử lý LLM + JSON):** Backend gom danh sách sự cố (kèm mã đơn, loại sự cố, mô tả, trạng thái), gửi tới LLM yêu cầu trả về JSON chuẩn:
  ```json
  {
    "overview": "Trong 7 ngày qua có 12 sự cố, tập trung chủ yếu vào lỗi khách không nghe máy và sai địa chỉ tại khu vực Quận 7.",
    "total_incidents": 12,
    "top_causes": [
      { "category": "CUSTOMER_UNREACHABLE", "count": 5, "summary": "Khách không nghe máy trong khung giờ hành chính" },
      { "category": "WRONG_ADDRESS", "count": 4, "summary": "Thiếu số nhà hoặc sai tên phường" }
    ],
    "critical_cases": [
      { "tracking_code": "LOG-20261209-0012", "reason": "Hàng dễ vỡ bị móp, khách từ chối nhận" }
    ],
    "recommended_actions": [
      "Yêu cầu gọi xác nhận trước khi xuất phát với các đơn giao giờ hành chính.",
      "Bật kiểm tra thiếu phường/quận khi trích xuất địa chỉ đầu vào."
    ]
  }
  ```
- **FR-G3 (Hiển thị & Lưu trữ):** Hiển thị báo cáo AI trực quan theo từng khối (Tổng quan, Nguyên nhân chính, Ca nghiêm trọng, Đề xuất hành động) và lưu bản tóm tắt vào bảng `ai_incident_summaries` để xem lại mà không cần gọi lại LLM.

### Module H: Dashboard Tổng quan
- **FR-H1:** Hiển thị 4 chỉ số KPI: Tổng đơn hàng, Đang giao (`IN_TRANSIT`), Tỷ lệ giao thành công (`DELIVERED`), Số sự cố đang mở (`OPEN`).
- **FR-H2:** Bảng/biểu đồ đơn giản phân bố đơn theo trạng thái và danh sách 5 sự cố mới nhất cần xử lý.

---

## 4. Thiết kế Cơ sở dữ liệu & Bộ nhớ đệm (PostgreSQL + Redis)

### 4.1. PostgreSQL — Lược đồ 6 bảng chuẩn hóa
Hệ thống sử dụng **PostgreSQL 16** làm cơ sở dữ liệu chính với **6 bảng chuẩn hóa**, quản lý schema bằng **Flyway** SQL migrations:

```mermaid
erDiagram
    USERS ||--o| SHIPPERS : "has profile"
    USERS ||--o{ ORDERS : "creates"
    SHIPPERS ||--o{ ORDERS : "delivers"
    ORDERS ||--o{ ORDER_STATUS_HISTORY : "tracks"
    USERS ||--o{ ORDER_STATUS_HISTORY : "changes"
    ORDERS ||--o{ INCIDENTS : "has"
    USERS ||--o{ INCIDENTS : "reports"

    USERS {
        uuid id PK
        string email UK
        string password_hash
        string full_name
        string phone
        enum role "ADMIN | SHIPPER"
        boolean is_active
        timestamp created_at
    }

    SHIPPERS {
        uuid id PK
        uuid user_id FK
        string vehicle_type
        string license_plate
        string current_area
        enum status "AVAILABLE | BUSY | OFFLINE"
        timestamp created_at
    }

    ORDERS {
        uuid id PK
        string tracking_code UK
        string receiver_name
        string receiver_phone
        string receiver_address
        string ward
        string district
        string city
        string item_description
        decimal cod_amount
        text delivery_note
        text raw_message
        enum status "PENDING | ASSIGNED | PICKED_UP | IN_TRANSIT | DELIVERED | FAILED | RETURNED | CANCELLED"
        uuid shipper_id FK
        uuid created_by FK
        timestamp created_at
        timestamp updated_at
    }

    ORDER_STATUS_HISTORY {
        uuid id PK
        uuid order_id FK
        string from_status
        string to_status
        text note
        uuid changed_by FK
        timestamp created_at
    }

    INCIDENTS {
        uuid id PK
        uuid order_id FK
        uuid reported_by FK
        enum incident_type
        enum severity "LOW | MEDIUM | HIGH"
        text description
        enum status "OPEN | IN_PROGRESS | RESOLVED"
        text resolution_note
        timestamp created_at
        timestamp resolved_at
    }

    AI_INCIDENT_SUMMARIES {
        uuid id PK
        string scope_type "ORDER | DATE_RANGE | SHIPPER"
        json scope_params
        json result_json
        uuid created_by FK
        timestamp created_at
    }
```

### 4.2. Redis — Thiết kế Cache & Token Management
Hệ thống sử dụng **Redis 7** cho 3 bài toán rõ ràng, gọn nhẹ (không lạm dụng gây phức tạp):

| Key Pattern | TTL | Mục đích | Cơ chế cập nhật / Xóa (Eviction) |
| :--- | :--- | :--- | :--- |
| `auth:blacklist:{jti}` | Thời gian sống còn lại của JWT | Thu hồi JWT ngay lập tức khi người dùng đăng xuất (`POST /api/auth/logout`) | Tự hết hạn khi JWT hết hạn |
| `track:{tracking_code}` | `60s` | Cache kết quả API Public Tracking (`GET /api/public/track/{trackingCode}`) giảm tải truy vấn cho PostgreSQL | Xóa key ngay lập tức (`evict`) mỗi khi đơn hàng đổi trạng thái |
| `ai:extract:{sha256}` & `ai:summary:{sha256}` | `15m` | Cache kết quả LLM theo hash nội dung đầu vào để tránh tốn token khi demo/retry giống hệt nhau | Tự hết hạn sau 15 phút |
| `ai:ratelimit:{userId}` | `60s` | Giới hạn tần suất gọi AI theo người dùng (chống bấm liên tục gây hết quota) | Tự reset sau 60 giây |

---

## 5. Yêu cầu Phi chức năng (Non-Functional Requirements)

1. **Tính toàn vẹn dữ liệu (Data Integrity):**
   - Chuyển trạng thái đơn hàng và ghi `order_status_history` phải nằm trong cùng 1 **Database Transaction** (`@Transactional`).
   - Không cho phép nhảy cóc trạng thái trái quy định State Machine.
2. **Độ tin cậy của AI & Redis (Resilience):**
   - Mọi phản hồi từ LLM bắt buộc dùng **Structured Output / JSON mode** và được validate bằng Jackson DTO + Jakarta Bean Validation trước khi trả về Frontend.
   - Đặt timeout hợp lý (15–20 giây) và có cơ chế báo lỗi rõ ràng khi API key hết quota hoặc mạng lỗi — tuyệt đối không làm hỏng luồng nhập đơn thủ công.
   - **Redis Graceful Fallback:** Nếu Redis tạm thời gián đoạn ở các luồng cache (`track:*`, `ai:*`), hệ thống tự fallback đọc/xử lý trực tiếp từ PostgreSQL hoặc LLM thay vì làm sập API.
3. **Bảo mật cơ bản (Security):**
   - Mật khẩu hash bằng `BCryptPasswordEncoder`.
   - API key của LLM chỉ lưu ở Backend (`.env` / `application.yml`), tuyệt đối không lộ ra Frontend.
   - Validate mọi input API đầu vào, chống SQL Injection (Spring Data JPA / Parameterized Query).
4. **Hiệu năng, Kiểm thử & Trải nghiệm (UX):**
   - Giao diện Shipper hiển thị tốt trên màn hình điện thoại (Responsive) với nút thao tác to, rõ ràng.
   - Các API danh sách có phân trang (`page`, `size`).
   - Tích hợp **Swagger UI** (`/swagger-ui.html`) qua Springdoc OpenAPI để kiểm thử nhanh từng API ngay sau mỗi Sprint.

---

## 6. Kiến trúc hệ thống & Tech Stack đã chốt

- **Frontend (`frontend/`):** React + Vite + TypeScript + Tailwind CSS + React Router + Axios.
- **Backend (`backend/`):**
  - Spring Boot 3.4.x (Java 17), sử dụng **Maven Wrapper** (`mvnw` / `mvnw.cmd`) để chạy độc lập không phụ thuộc Maven global.
  - Spring Web, Spring Security + JWT (`jjwt`), Spring Data JPA, Flyway Migration, Spring Data Redis, Jakarta Bean Validation, Springdoc OpenAPI.
  - Tích hợp **Google Gemini API (`gemini-2.5-flash`)** qua Spring `RestClient` + Jackson DTO (ép Structured JSON output).
- **Database & Infrastructure (`docker-compose.yml`):** PostgreSQL 16 + Redis 7 chạy qua Docker Compose.

### Cấu trúc thư mục Monorepo mục tiêu
```text
logistic/
├── backend/                # Spring Boot 3 + Maven Wrapper (mvnw / mvnw.cmd)
├── frontend/               # React + Vite + TypeScript + Tailwind CSS
├── docs/                   # SRS.md & SPRINT_PLAN.md
├── docker-compose.yml      # PostgreSQL 16 + Redis 7
├── .env.example            # Biến môi trường mẫu (DB, Redis, JWT, LLM Key)
└── README.md               # Hướng dẫn chạy & tài khoản demo
```
