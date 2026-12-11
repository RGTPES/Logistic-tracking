# BÁO CÁO KẾT QUẢ UNIT TEST & KIỂM TRA FRONTEND
## Dự án: Hệ thống Theo dõi Đơn Giao Hàng (Đề tài 15 + Gemini AI)

**Ngày kiểm thử:** 09/12/2026  
**Framework kiểm thử:** Vitest `3.2.7` + React Testing Library `@testing-library/react` `16.3.3` + `@testing-library/jest-dom` + `jsdom` `26.1.0`  
**Lệnh chạy test:** `npm --prefix d:\FORCODE\logistic\frontend run test` (`vitest run`)  
**Lệnh build kiểm tra TypeScript & Vite:** `npm --prefix d:\FORCODE\logistic\frontend run build` (`tsc -b && vite build`)

---

## 1. Tóm tắt kết quả thực thi

| Hạng mục kiểm tra | Kết quả | Thời gian / Chi tiết quan sát |
| :--- | :--- | :--- |
| **Vitest Unit & Component Tests** | **PASSED (5/5 files, 23/23 tests)** | `12.32s` (exit code `0`) |
| **TypeScript + Vite Production Build** | **PASSED** | `1693 modules transformed`, built in `6.13s` (exit code `0`) |
| **Design Hygiene Audit (`gemini-frontend-design`)** | **HYGIENE_AUDIT_PASSED** | 0 `transition-all`, 0 em-dash (`—`), 0 `text-xs` (`< 13px`) |

---

## 2. Chi tiết 5 Script Unit Test & Kết quả từng Test Case

### Script 1: `frontend/src/utils/__tests__/trackingMask.test.ts` — **3/3 PASSED (7ms)**
Kiểm tra logic che thông tin nhạy cảm trên trang tra cứu công khai `/track` (`FR-E3`):
1. `masks middle digits of standard 10-digit Vietnamese phone numbers`: Đảm bảo `0912345678` → `091****678`, `0902000001` → `090****001`.
2. `handles short, empty, or null phone inputs gracefully`: Xử lý an toàn SĐT rỗng/null (`"Đang cập nhật"`) và SĐT ngắn (`1234` → `****`, `123456` → `12**56`).
3. `formats public area using only district and city without street details`: Chỉ hiển thị Quận/Huyện + Thành phố, không làm lộ số nhà và tên đường.

### Script 2: `frontend/src/utils/__tests__/orderStateMachine.test.ts` — **7/7 PASSED (11ms)**
Kiểm tra chặt chẽ State Machine vòng đời đơn hàng (`FR-C5`):
1. `allows ADMIN to assign and cancel from PENDING`: Admin được chuyển `PENDING` → `ASSIGNED` hoặc `CANCELLED`.
2. `blocks SHIPPER from transitioning PENDING orders or cancelling orders`: Shipper bị chặn chuyển đơn `PENDING` hoặc hủy đơn.
3. `allows SHIPPER to follow the valid delivery lifecycle step-by-step`: Shipper chuyển đúng tuần tự `ASSIGNED` → `PICKED_UP` → `IN_TRANSIT` → `DELIVERED` hoặc `FAILED`.
4. `blocks skipping states (for example PENDING -> DELIVERED or ASSIGNED -> DELIVERED)`: Chặn nhảy cóc trạng thái ở cả 2 vai trò.
5. `allows ADMIN to reassign or return FAILED orders but blocks SHIPPER`: Chỉ Admin được giao lại (`FAILED` → `ASSIGNED`) hoặc hoàn hàng (`FAILED` → `RETURNED`).
6. `enforces terminal states (DELIVERED, RETURNED, CANCELLED) cannot transition further`: Khóa chuyển tiếp ở 3 trạng thái kết thúc.
7. `allows shipper assignment only on PENDING and FAILED statuses`: Chỉ cho phân công tài xế khi đơn đang `PENDING` hoặc `FAILED`.

### Script 3: `frontend/src/services/__tests__/aiService.test.ts` — **6/6 PASSED (23ms)**
Kiểm tra 2 tính năng Gemini AI (`Module F` & `Module G`):
1. `parseVietnameseOrderMessage > extracts full Vietnamese message with phone, district, city, items, COD, and note`: Bóc tách chính xác tin nhắn chuẩn (`Chị Lan`, `0912345678`, `45 Lê Lợi`, `Quận 1`, `TP. Hồ Chí Minh`, `450000`, `HIGH`, phát hiện thiếu `ward`).
2. `parseVietnameseOrderMessage > extracts abbreviated message without Vietnamese diacritics`: Bóc tách tin nhắn viết tắt không dấu (`gui a nam ... q5 hcm ... cod 350k`).
3. `parseVietnameseOrderMessage > detects zero COD ("ko thu ho") and reports missing district/city`: Nhận diện đúng không thu hộ (`0`) và đưa `district`, `city` vào `missingFields` (`MEDIUM`).
4. `parseVietnameseOrderMessage > returns LOW confidence and nulls for unrelated/junk input without throwing`: Tin nhắn rác không gây crash, trả về `LOW` và các trường `null`.
5. `buildGroundedIncidentSummary > handles empty incident list gracefully`: Trả về `totalIncidents = 0` khi không có sự cố.
6. `buildGroundedIncidentSummary > aggregates exact counts and grounded tracking codes without hallucination`: Đếm đúng tổng `3` sự cố, gom đúng nhóm nguyên nhân nhiều nhất (`Khách không nghe máy`: `2`), đưa ca nghiêm trọng `LOG-20261209-0038` vào `criticalCases` và sinh hành động đề xuất phù hợp.

### Script 4: `frontend/src/services/__tests__/orderAndIncidentService.test.ts` — **4/4 PASSED (27ms)**
Kiểm tra tích hợp service lưu trữ `localStorage` (chế độ xem trước):
1. `runs complete order lifecycle: create -> assign -> picked_up -> in_transit -> delivered`: Tạo đơn mới, tự sinh mã `LOG-YYYYMMDD-XXXX`, gán Shipper và chạy đủ 5 mốc lịch sử tới `DELIVERED`.
2. `rejects invalid state transition (PENDING -> DELIVERED)`: Ném lỗi `Không thể chuyển trạng thái` khi nhảy cóc.
3. `creates an incident with markOrderFailed=true and resolves it with resolvedAt`: Shipper báo sự cố đánh `FAILED` cho đơn đồng thời Admin xử lý chuyển `RESOLVED` và ghi nhận `resolvedAt`.
4. `masks sensitive phone and street address on public tracking lookup`: Tra cứu `LOG-20261209-0014` che đúng SĐT (`091****678`) và không lộ `45 Lê Lợi`.

### Script 5: `frontend/src/components/__tests__/LoginAndTracking.test.tsx` — **3/3 PASSED (568ms)**
Kiểm tra giao diện React Component với React Testing Library + `jsdom`:
1. `renders LoginPage with 3-slide carousel tabs and role preset switcher`: Hiển thị form đăng nhập, bấm tab `Tài xế (Shipper)` tự điền email `shipper1@logistic.local`, bấm tab carousel `Hoàn tất` hiển thị đúng caption slide 3.
2. `looks up tracking code on PublicTrackingPage and displays masked phone and timeline`: Nhập `LOG-20261209-0014` → bấm `Tra cứu` → hiển thị `Nguyễn Thị Lan`, `091****678`, `Quận 1, TP. Hồ Chí Minh` và timeline hành trình.
3. `shows error alert when tracking code does not exist`: Nhập mã không tồn tại `LOG-99999999-0000` → hiển thị thông báo lỗi `Không tìm thấy thông tin`.

---

## 3. Log đầu ra thực tế từ Terminal (`vitest run`)

```text
> logistic-tracking-frontend@0.1.0 test
> vitest run

 RUN  v3.2.7 d:/FORCODE/logistic/frontend

 ✓ src/utils/__tests__/trackingMask.test.ts (3 tests) 7ms
 ✓ src/utils/__tests__/orderStateMachine.test.ts (7 tests) 11ms
 ✓ src/services/__tests__/aiService.test.ts (6 tests) 23ms
 ✓ src/services/__tests__/orderAndIncidentService.test.ts (4 tests) 27ms
 ✓ src/components/__tests__/LoginAndTracking.test.tsx (3 tests) 568ms
   ✓ LoginPage and PublicTrackingPage UI > renders LoginPage with 3-slide carousel tabs and role preset switcher  337ms

 Test Files  5 passed (5)
      Tests  23 passed (23)
   Start at  17:54:24
   Duration  12.32s (transform 719ms, setup 6.19s, collect 6.09s, tests 636ms, environment 23.10s, prepare 3.57s)
```
