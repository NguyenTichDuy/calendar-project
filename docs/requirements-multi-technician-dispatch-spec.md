# Requirement: Điều phối nhiều thợ (Multi-technician Auto-dispatch)

> Tính năng cho **AC Service Scheduler**. Mục tiêu: mỗi sáng điều phối viên bấm **một nút**
> để hệ thống **tự chia job cho các thợ** (ai gần làm chỗ gần) **và sắp thứ tự đi** cho từng
> thợ, nhằm giảm tổng quãng đường toàn đội và bớt công sắp tay.
>
> Tài liệu này được brainstorm từ lời khách thô tại
> `requirements-multi-technician-dispatch.md`. Các quyết định MVP bên dưới là **đề xuất nội
> bộ — CẦN KHÁCH XÁC NHẬN** (xem mục 11), chưa chốt cứng.

- **Phiên bản:** 0.1 (bản nháp để rà soát)
- **Phạm vi:** MVP — **1 ngày, tất cả thợ active**, tối ưu thuần khoảng cách + cân bằng nhẹ.
- **Liên quan:** `apps/api` (TypeORM `CalendarEvent`, `Worker`), `apps/web` (Leaflet, react-query).
- **Phụ thuộc:** ⚠️ Tính năng này **xây trên nền `requirements-route-optimization.md`** —
  dùng lại geocoding (`lat/lng`), ma trận khoảng cách Haversine, và TSP (nearest-neighbor +
  2-opt). **Route-optimization cần làm trước hoặc làm chung.**

---

## 1. Bối cảnh & vấn đề

Hiện tại job được gán cho thợ **thủ công** trên lịch. Với "mấy chục thợ" chạy ngoài đường và
hàng trăm job rải khắp thành phố mỗi ngày, việc chia tay vừa tốn cả tiếng đồng hồ của điều
phối viên, vừa dễ cho ra phân công kém: thợ quận này chạy qua quận kia, đi lòng vòng, tốn
xăng, trễ hẹn khách.

Route-optimization (đã có spec) chỉ giải **một nửa** bài toán: nó sắp thứ tự đi cho **một thợ
đã được giao sẵn job**. Tính năng này thêm nửa còn lại — **quyết định job nào về thợ nào** —
rồi tối ưu thứ tự cho từng thợ. Về mặt thuật toán đây là bài toán **VRP (Vehicle Routing
Problem)**: phân bổ M job cho N thợ + định tuyến mỗi thợ.

## 2. Mục tiêu & chỉ số thành công

- Giảm **tổng quãng đường di chuyển toàn đội/ngày** ≥ 15% so với phân công thủ công (đo trên
  dữ liệu mẫu).
- Điều phối viên ra được phương án điều phối **một ngày trong < 3 thao tác** (chọn ngày → bấm
  "Tự động điều phối" → "Áp dụng").
- Cân bằng tải hợp lý: chênh lệch số job giữa thợ nhiều việc nhất và ít việc nhất **≤ cấu hình**
  (mặc định gợi ý ≤ 2 job) khi đủ thợ.

## 3. Người dùng & user stories

- **Điều phối viên (Dispatcher)** — vai trò chính.
  - US-1: Tôi muốn chọn **một ngày** và xem tất cả job đủ điều kiện điều phối (kèm job chưa gán
    được tô riêng) trên bản đồ/danh sách để nắm phân bố.
  - US-2: Tôi muốn bấm **"Tự động điều phối"** để hệ thống **gán job cho các thợ** và **sắp thứ
    tự đi** cho từng thợ trong một lần.
  - US-3: Tôi muốn xem **preview** kết quả: mỗi thợ làm những job nào, thứ tự đánh số, tổng km
    và tổng thời gian của thợ đó, và tổng km toàn đội — **trước** khi áp dụng.
  - US-4: Tôi muốn **chỉnh tay thứ tự điểm dừng trong một thợ** (kéo-thả) và thấy số liệu cập
    nhật ngay.
  - US-5: Tôi muốn bấm **"Áp dụng"** để ghi phân công (`workerId`) và giờ bắt đầu các job, có
    **bảng diff/cảnh báo** các job bị đổi thợ hoặc lệch giờ để xác nhận trước khi commit.
- **Kỹ thuật viên (Technician)** — phụ (chỉ xem): xem lộ trình ngày của mình theo thứ tự (kế
  thừa US-5 của route-optimization).

## 4. Yêu cầu chức năng

### 4.1 Thu thập job đủ điều kiện
- FR-1: Phạm vi một lần điều phối = **một ngày + tất cả thợ `active`**.
- FR-2: Job tham gia điều phối phải thoả: là job **một lần** (`recurrenceRule = null`), trạng
  thái `scheduled`, **đã geocode thành công** (`geocodeStatus = success`, có `lat/lng`).
- FR-3: Tham gia gồm **cả job chưa gán (`workerId = null`) lẫn job đã gán** — thuật toán được
  **gán lại** thợ cho job đã gán.
- FR-4: Job **không đủ điều kiện** (đang `in_progress`/`done`/`cancelled`, recurring, hoặc chưa
  geocode) **không tham gia** điều phối; hiển thị trong danh sách kèm nhãn lý do, không làm hỏng
  bản đồ.

### 4.2 Tự động gán + tối ưu
- FR-5: Nút **"Tự động điều phối"** cho ngày đã chọn → trả về phương án `{ mỗi thợ: danh sách
  job theo thứ tự, tổng km, tổng phút }` + danh sách job **không gán được** (nếu thiếu năng lực).
- FR-6: Điểm xuất phát mỗi thợ = **`homeLat/Lng` của thợ**, fallback **depot chung** khi thợ
  chưa có toạ độ nhà (kế thừa route-optimization).
- FR-7: Mục tiêu tối ưu MVP = **giảm tổng quãng đường** + **cân bằng nhẹ số job** (xem FR-8).
  **Không** ràng buộc giờ hẹn cứng ở MVP.
- FR-8: Cân bằng tải: mỗi thợ có **cap số job tối đa/ngày** (cấu hình `maxJobsPerWorker`); thuật
  toán không vượt cap. Nếu tất cả thợ đầy cap mà còn job → các job đó để **không gán** + cảnh báo.
- FR-9: Tổng km/thời gian được hiển thị **theo từng thợ** và **toàn đội**.

### 4.3 Preview & chỉnh tay
- FR-10: Hiển thị preview trên **bản đồ** (marker tô màu theo thợ, đánh số thứ tự, polyline nối
  từng thợ) **và** danh sách gom nhóm theo thợ.
- FR-11: Cho phép **kéo-thả sắp lại thứ tự điểm dừng trong cùng một thợ**; tổng km/thời gian của
  thợ đó tính lại ngay (client-side, dựa trên ma trận khoảng cách đã lấy).
- FR-12 (MVP): **Chưa hỗ trợ kéo job sang thợ khác** trong UI (xem mục 10). Muốn đổi thợ thì
  chạy lại "Tự động điều phối" hoặc sửa thủ công qua màn Lịch.

### 4.4 Áp dụng & cảnh báo
- FR-13: Nút **"Áp dụng"** → với mỗi thợ, cập nhật **`workerId`** và **giờ bắt đầu** từng job
  theo thứ tự: `giờ bắt đầu kế tiếp = giờ kết thúc trước đó + thời gian di chuyển + đệm
  (defaultBufferMinutes)`. Giữ nguyên **thời lượng** mỗi job. Ghi qua API PATCH hiện có.
- FR-14: Trước khi commit, hiển thị **bảng diff/cảnh báo**: (a) job bị **đổi thợ**, (b) job bị
  **lệch giờ bắt đầu**, (c) job **không gán được**. Điều phối viên xác nhận mới ghi.
- FR-15: Áp dụng là thao tác hàng loạt; nếu một số PATCH lỗi → báo rõ job nào thất bại, không
  để trạng thái nửa vời mơ hồ.

## 5. Yêu cầu phi chức năng
- NFR-1 (Hiệu năng): Với quy mô mục tiêu (vài chục thợ × ≤ vài trăm job/ngày), "Tự động điều
  phối" trả kết quả trong **vài giây**. (Ngưỡng cụ thể chốt sau khi biết quy mô thật — xem mục 11.)
- NFR-2 (Rate limit & cache): Tôn trọng giới hạn geocoding (Nominatim ~1 req/s); toạ độ cache
  trên job, **không geocode lại** khi điều phối — chỉ dùng `lat/lng` đã có.
- NFR-3 (Chi phí): Ưu tiên **OSM miễn phí / mã nguồn mở** ở MVP (xem mục 8).
- NFR-4 (Bảo mật): Địa chỉ/toạ độ khách là dữ liệu nhạy cảm — không log ra ngoài.
- NFR-5 (i18n): Nhãn UI tiếng Việt.

## 6. Thay đổi mô hình dữ liệu (TypeORM)

`Worker` (thêm):
- `homeLat: number | null`, `homeLng: number | null` — điểm xuất phát riêng của thợ
  (dùng chung với route-optimization).

`CalendarEvent` — **tái dùng** các trường do route-optimization thêm:
- `latitude/longitude`, `geocodeStatus`, `geocodedAt` (không thêm mới ở tính năng này).

`AppSettings` (mới, hoặc biến môi trường — dùng chung route-optimization, bổ sung 1 trường):
- `depotLat`, `depotLng` (depot chung), `defaultBufferMinutes` (đệm giữa job),
  `optimizeProfile` (`driving`), **`maxJobsPerWorker`** (cap cân bằng tải — mới).

> Lưu ý: MVP **không** thêm field skill/level/giờ-làm-việc vào `Worker`, **không** thêm
> `requiredSkill`/`priority`/`hardTimeWindow` vào `Event` (xem mục 10).

## 7. API (đề xuất)

| Method | Path | Mô tả |
| ------ | ---- | ----- |
| POST | `/api/dispatch/auto-assign` | Body `{ date, workerIds?, maxJobsPerWorker? }` → `{ assignments: [{ workerId, stops: [{eventId, order, etaArrive, legDistanceKm, legDurationMin}], totalDistanceKm, totalDurationMin, geometry }], unassigned: [eventId], teamTotalDistanceKm, teamTotalDurationMin }` |
| POST | `/api/dispatch/apply` | Body `{ date, assignments: [{ workerId, order: eventId[] }] }` → cập nhật `workerId` + giờ bắt đầu các job; trả về kết quả từng job (ok/fail) |

- `auto-assign` **tái dùng `/api/routes/optimize`** của route-optimization nội bộ: sau khi gán
  job → thợ, gọi tối ưu thứ tự cho từng thợ.
- `apply` dùng lại logic cập nhật giờ của `/api/routes/apply`, mở rộng để **ghi cả `workerId`**.

## 8. Phụ thuộc kỹ thuật & lựa chọn (đề xuất cho MVP)

Dùng lại trọn bộ **OSM miễn phí, không API key** của route-optimization:

- **Bản đồ:** `leaflet` + `react-leaflet`, tile OpenStreetMap.
- **Geocoding:** Nominatim (OSM) — đã geocode sẵn ở luồng tạo/sửa job; điều phối chỉ đọc cache.
- **Ma trận khoảng cách:** Haversine (đường chim bay) — nhanh, không phụ thuộc ngoài. (Nâng cấp
  sau: OSRM cho khoảng cách đường thực.)
- **Thuật toán (2 bước):**
  1. **Gán job → thợ:** greedy — gán mỗi job cho thợ phù hợp nhất (gần điểm xuất phát/cụm hiện
     có nhất) **trong giới hạn `maxJobsPerWorker`** để cân bằng. (Cân nhắc sweep/savings nếu cần
     chất lượng cao hơn.)
  2. **Định tuyến mỗi thợ:** TSP điểm xuất phát cố định — **nearest-neighbor + 2-opt** (tái dùng
     route-optimization, đủ tốt cho ≤ ~25 điểm/thợ).

## 9. Tiêu chí chấp nhận (acceptance criteria)

- AC-1: Tạo 15 job đã geocode trong cùng ngày, có 3 thợ active → bấm "Tự động điều phối" → mỗi
  thợ nhận một cụm job hợp lý, không thợ nào vượt `maxJobsPerWorker`.
- AC-2: Preview hiển thị marker tô màu theo thợ, đánh số thứ tự, polyline mỗi thợ, kèm tổng km
  từng thợ và toàn đội.
- AC-3: Kéo-thả đổi thứ tự trong một thợ → tổng km/thời gian của thợ đó cập nhật ngay.
- AC-4: Bấm "Áp dụng" → `workerId` và giờ bắt đầu các job được ghi đúng, không chồng giờ trong
  một thợ, phản ánh đúng trên màn Lịch; bảng diff liệt kê đúng job đổi thợ/lệch giờ trước khi
  commit.
- AC-5: Có job chưa geocode / recurring / đang làm → không tham gia điều phối, hiển thị nhãn lý
  do, không làm hỏng kết quả.
- AC-6: Số thợ không đủ (mọi thợ đầy cap) → job thừa nằm ở danh sách "không gán được" + cảnh báo,
  không bị nhồi quá cap.

## 10. Ngoài phạm vi (giai đoạn sau)
- **Ràng buộc kỹ năng/tay nghề** (máy lớn/nhỏ): cần thêm model skill cho `Worker` + `requiredSkill`
  cho job, gán có ràng buộc cứng/mềm. (Khách đã đồng ý "làm cơ bản trước".)
- **Time window cứng** (khoá giờ hẹn): MVP chỉ tối ưu khoảng cách + cảnh báo lệch giờ.
- **Giờ làm việc / ca / lịch nghỉ theo ngày** của thợ; capacity theo giờ thay vì theo số job.
- **Kéo marker/job sang thợ khác** trực tiếp trên bản đồ.
- **Đa ngày** trong một lần điều phối.
- Định tuyến theo **đường thực (OSRM)**, GPS realtime, ETA theo giao thông.

## 11. Quyết định đã chốt cho MVP (ĐỀ XUẤT — chờ khách xác nhận)

| # | Vấn đề | Quyết định đề xuất |
|---|--------|--------------------|
| 1 | **Mục tiêu tối ưu** | Giảm **tổng km** + **cân bằng nhẹ số job**; giờ hẹn **mềm**, cảnh báo khi lệch |
| 2 | **Giờ hẹn** | Giờ job coi là **mềm**, thuật toán được đổi; time-window cứng → phase sau |
| 3 | **Tay nghề thợ** | **Không** đưa vào MVP — coi mọi thợ như nhau |
| 4 | **Cân bằng tải** | Có, mức nhẹ — cap `maxJobsPerWorker` |
| 5 | **Phạm vi 1 lần** | 1 ngày + tất cả thợ active |
| 6 | **Job tham gia** | Job một lần, `scheduled`, đã geocode; cả chưa gán lẫn đã gán (được gán lại) |
| 7 | **Recurring** | Ngoài phạm vi (read-only như route-opt) |
| 8 | **Điểm xuất phát** | Nhà thợ → fallback depot chung |
| 9 | **Stack** | OSM miễn phí + Haversine + heuristic (dùng lại route-opt) |
| 10 | **Thuật toán** | Greedy gán có cap → TSP nearest-neighbor + 2-opt mỗi thợ |
| 11 | **Chỉnh tay** | Đổi thứ tự trong 1 thợ ở MVP; kéo job sang thợ khác → phase sau |
| 12 | **Áp dụng** | Ghi `workerId` + giờ bắt đầu hàng loạt, có diff/cảnh báo trước commit |

**4 câu hỏi ưu tiên hỏi khách để chốt cứng:**
1. Khi xung đột: ưu tiên **giảm km** hay **đúng giờ hẹn**?
2. Giờ trên job là **hẹn cứng với khách** hay máy được tự đổi?
3. MVP có cần phân biệt **tay nghề thợ** không, hay coi như nhau trước?
4. Quy mô thật: bao nhiêu **thợ** và bao nhiêu **job/ngày**? (để chốt NFR hiệu năng)
