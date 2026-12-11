# Hệ thống Điều phối Giao hàng & Theo dõi Vận đơn (Logistics Order Tracking)

Ứng dụng web quản lý điều phối giao nhận nội bộ và tra cứu vận đơn công khai, tích hợp **Google Gemini AI** (trích xuất đơn hàng từ tin nhắn tự do & tóm tắt sự cố giao hàng).

## Kiến trúc & Công nghệ

- **Frontend (`frontend/`)**: React + TypeScript + Vite + Tailwind CSS + Axios (`http://localhost:5173`)
- **Backend (`backend/`)**: Spring Boot 3.4.3 (Java 17 + Maven Wrapper), Spring Security + JWT (`jjwt`), Spring Data JPA, Flyway Migration, Spring Data Redis, Springdoc OpenAPI, Google Gemini REST API (`gemini-3.5-flash-lite`) qua `RestClient` (`http://localhost:8080`)
- **Database & Cache (`docker-compose.yml`)**: PostgreSQL 16 + Redis 7

## Tài liệu dự án

- Đặc tả yêu cầu (SRS): `docs/SRS.md`
- Kế hoạch triển khai theo Sprint: `docs/SPRINT_PLAN.md`
- Báo cáo kiểm thử Frontend: `docs/FRONTEND_TEST_REPORT.md`
- Báo cáo kiểm thử Backend: `docs/BACKEND_TEST_REPORT.md`

## Hướng dẫn cài đặt & chạy cục bộ

### 1. Yêu cầu môi trường
- **Java 17** (JDK 17)
- **Node.js 18+** & npm
- **Docker Desktop** (để chạy PostgreSQL 16 và Redis 7)

### 2. Cấu hình biến môi trường
Sao chép `.env.example` thành `.env` ở thư mục gốc và điền `GEMINI_API_KEY` (Spring Boot đã cấu hình `spring.config.import` để tự động đọc file `.env` mỗi lần chạy, kể cả khi chạy từ thư mục gốc hoặc từ `backend/`; các luồng nhập tay vẫn hoạt động bình thường nếu để trống key):

```powershell
Copy-Item .env.example .env
```

Các biến mặc định trong `.env.example`:
- `POSTGRES_DB=logistic_db`, `POSTGRES_USER=logistic_user`, `POSTGRES_PASSWORD=logistic_pass`, `POSTGRES_PORT=5432`
- `REDIS_HOST=localhost`, `REDIS_PORT=6379`
- `SERVER_PORT=8080`, `CORS_ALLOWED_ORIGINS=http://localhost:5173`
- `JWT_SECRET=...` (tối thiểu 32 ký tự), `GEMINI_API_KEY=...`, `GEMINI_MODEL=gemini-3.5-flash-lite`

### 3. Khởi động PostgreSQL & Redis
```powershell
docker compose up -d
```

### 4. Chạy Backend (Spring Boot)
Flyway sẽ tự động migrate schema (`V1__init_schema.sql`) và `DataSeeder` tạo sẵn tài khoản mẫu khi khởi động:

```powershell
.\backend\mvnw.cmd -f .\backend\pom.xml spring-boot:run
```

- Health check: `http://localhost:8080/api/health`
- Swagger UI: `http://localhost:8080/swagger-ui.html`

### 5. Chạy Frontend (React + Vite)
```powershell
cd frontend
npm install
npm run dev
```

- Giao diện chính / Đăng nhập: `http://localhost:5173/login`
- Trang tra cứu công khai (không cần đăng nhập): `http://localhost:5173/track`

## Tài khoản mẫu (tạo tự động bởi `DataSeeder`)

| Vai trò | Email | Mật khẩu |
| :--- | :--- | :--- |
| `ADMIN` | `admin@logistic.local` | `Admin@123` |
| `SHIPPER` | `shipper1@logistic.local` | `Shipper@123` |
| `SHIPPER` | `shipper2@logistic.local` | `Shipper@123` |

## Chạy kiểm thử (Unit Tests & Build)

- **Backend (JUnit 5 + Mockito + MockRestServiceServer):**
  ```powershell
  .\backend\mvnw.cmd -f .\backend\pom.xml test
  ```
- **Frontend (Vitest + TypeScript build):**
  ```powershell
  cd frontend
  npm test
  npm run build
  ```
