# Requirement: Bản đồ điều phối & Tối ưu lộ trình

> Tính năng mới cho **AC Service Scheduler**. Mục tiêu: giúp điều phối viên nhìn các
> công việc (job) trong ngày trên bản đồ và tự động sắp xếp thứ tự thực hiện sao cho
> tổng quãng đường / thời gian di chuyển giữa các điểm dịch vụ là nhỏ nhất.

- **Phiên bản:** 0.1 (bản nháp để rà soát)
- **Phạm vi:** MVP — 1 ngày, 1 kỹ thuật viên mỗi lần tối ưu.
- **Liên quan:** `apps/api` (TypeORM `CalendarEvent`, `Worker`), `apps/web` (FullCalendar,
  react-query).

---

## 1. Bối cảnh & vấn đề

Hiện tại lịch chỉ hiển thị job theo thời gian. Một kỹ thuật viên máy lạnh thường có
nhiều điểm đến trong ngày ở các địa chỉ khác nhau; việc sắp xếp thủ công dễ gây di
chuyển lòng vòng, tốn xăng và thời gian. Tính năng này thêm **góc nhìn không gian (bản
đồ)** và **gợi ý lộ trình tối ưu** để giảm quãng đường, tăng số job xử lý được mỗi ngày.

## 2. Mục tiêu & chỉ số thành công

- Giảm tổng quãng đường di chuyển/ngày của một thợ ≥ 15% so với thứ tự ban đầu (đo trên
  dữ liệu mẫu).
- Điều phối viên xem được lộ trình đề xuất và **áp dụng** (cập nhật giờ bắt đầu các job)
  trong < 3 thao tác.
- Geocode thành công ≥ 95% địa chỉ hợp lệ.

## 3. Người dùng & user stories

- **Điều phối viên (Dispatcher)** — vai trò chính.
  - US-1: Là điều phối viên, tôi muốn xem tất cả job của một ngày trên bản đồ, tô màu
    theo kỹ thuật viên, để nắm phân bố địa lý.
  - US-2: Tôi muốn chọn **1 kỹ thuật viên + 1 ngày** và xem **lộ trình đề xuất** (thứ tự
    các điểm dừng được đánh số) kèm **tổng km và tổng thời gian di chuyển**.
  - US-3: Tôi muốn bấm **"Tối ưu"** để hệ thống tự sắp thứ tự, và bấm **"Áp dụng"** để
    cập nhật giờ bắt đầu các job theo lộ trình (giữ nguyên thời lượng từng job).
  - US-4: Tôi muốn **kéo-thả sắp xếp lại** thứ tự điểm dừng thủ công và thấy tổng km/thời
    gian cập nhật ngay.
- **Kỹ thuật viên (Technician)** — phụ (chỉ xem).
  - US-5: Tôi muốn xem lộ trình ngày của mình theo thứ tự và mở **chỉ đường** (Google/Apple
    Maps) cho từng chặng.

## 4. Yêu cầu chức năng

### 4.1 Geocoding (địa chỉ → toạ độ)
- FR-1: Khi tạo/sửa job có `address`, hệ thống chuyển địa chỉ thành `latitude/longitude`
  và lưu cache trên bản ghi job.
- FR-2: Geocoding chạy **bất đồng bộ** (không chặn lưu job); trạng thái: `pending` →
  `success` | `failed`.
- FR-3: Nếu geocode thất bại, job vẫn hiển thị trong danh sách nhưng **không lên bản đồ**;
  có nhãn cảnh báo và nút "Thử lại / nhập toạ độ thủ công".
- FR-4: Cho phép nhập **toạ độ thủ công** để ghi đè (trường hợp địa chỉ mơ hồ).

### 4.2 Hiển thị bản đồ
- FR-5: Thêm màn hình **"Bản đồ"** (tab cạnh "Lịch").
- FR-6: Bộ lọc: **ngày** (mặc định hôm nay) và **kỹ thuật viên** (1 hoặc tất cả).
- FR-7: Mỗi job là một **marker** trên bản đồ, **tô màu theo kỹ thuật viên** (dùng
  `Worker.color` sẵn có). Marker hiển thị popup: tiêu đề, khách hàng, địa chỉ, giờ, trạng
  thái.
- FR-8: Khi xem lộ trình của 1 thợ: marker được **đánh số thứ tự** (1, 2, 3…) và nối bằng
  **đường tuyến (polyline)**.
- FR-9: Hiển thị **điểm xuất phát (depot)** — văn phòng hoặc vị trí nhà thợ — làm điểm bắt
  đầu (và tuỳ chọn điểm kết thúc).

### 4.3 Tối ưu lộ trình
- FR-10: Nút **"Tối ưu lộ trình"** cho (kỹ thuật viên + ngày) đã chọn → trả về thứ tự các
  điểm dừng nhằm **giảm tổng quãng đường** (bài toán TSP có điểm xuất phát cố định).
- FR-11: Hiển thị **tổng quãng đường (km)** và **tổng thời gian di chuyển (phút)** trước
  và sau khi tối ưu để so sánh.
- FR-12: Nút **"Áp dụng"** → cập nhật **giờ bắt đầu** từng job theo thứ tự tối ưu:
  `giờ bắt đầu kế tiếp = giờ kết thúc trước đó + thời gian di chuyển (+ đệm cấu hình được)`.
  Giữ nguyên thời lượng mỗi job. Ghi đè qua API PATCH hiện có.
- FR-13: Cho phép **kéo-thả** sắp xếp lại danh sách điểm dừng; tổng km/thời gian tính lại
  ngay (client-side, dựa trên ma trận khoảng cách đã lấy).
- FR-14 (MVP): **Chỉ tối ưu theo khoảng cách**, không ràng buộc khung giờ hẹn. Khi bấm
  "Áp dụng" làm thay đổi giờ bắt đầu của job, hiển thị **cảnh báo** danh sách job bị lệch
  giờ để điều phối viên xác nhận. (Ràng buộc time window — "khoá" giờ hẹn cứng — đưa sang
  giai đoạn sau, xem mục 10.)

### 4.4 Chỉ đường
- FR-15: Mỗi điểm dừng có nút "Chỉ đường" mở deep-link tới Google Maps/Apple Maps với toạ
  độ đích.

## 5. Yêu cầu phi chức năng
- NFR-1 (Hiệu năng): Tối ưu cho ≤ 25 điểm dừng trả kết quả < 2s.
- NFR-2 (Rate limit): Tôn trọng giới hạn của dịch vụ geocoding (vd Nominatim ~1 req/s);
  có hàng đợi + cache để tránh vượt hạn.
- NFR-3 (Chi phí): Ưu tiên phương án **miễn phí / mã nguồn mở** ở MVP (xem mục 8).
- NFR-4 (Bảo mật & riêng tư): Địa chỉ khách hàng là dữ liệu nhạy cảm — không log toạ độ ra
  ngoài, chỉ gọi dịch vụ bên thứ ba khi cần geocode.
- NFR-5 (i18n): Nhãn UI hỗ trợ tiếng Việt.

## 6. Thay đổi mô hình dữ liệu (TypeORM)

`CalendarEvent` (thêm trường):
- `latitude: number | null`, `longitude: number | null`
- `geocodeStatus: 'pending' | 'success' | 'failed'` (mặc định `pending` khi có address)
- `geocodedAt: Date | null`

`Worker` (thêm):
- `homeLat: number | null`, `homeLng: number | null` — điểm xuất phát riêng của thợ.
  **Đã chốt:** điểm xuất phát ưu tiên dùng vị trí nhà thợ; nếu trống thì **fallback về
  depot chung**.

`AppSettings` (mới, hoặc biến môi trường):
- `depotLat`, `depotLng` (depot chung — dùng khi thợ chưa có toạ độ nhà),
  `defaultBufferMinutes` (đệm giữa các job), `optimizeProfile` (`driving`).

## 7. API (đề xuất)

| Method | Path | Mô tả |
| ------ | ---- | ----- |
| POST | `/api/events` / PATCH `/api/events/:id` | Bổ sung kích hoạt geocode khi có `address`; chấp nhận `latitude/longitude` ghi đè thủ công |
| POST | `/api/events/:id/geocode` | Geocode lại 1 job |
| POST | `/api/routes/optimize` | Body `{ workerId, date }` → `{ stops: [{eventId, order, etaArrive, legDistanceKm, legDurationMin}], totalDistanceKm, totalDurationMin, geometry }` |
| POST | `/api/routes/apply` | Body `{ workerId, date, order: eventId[] }` → cập nhật giờ bắt đầu các job theo thứ tự |

## 8. Phụ thuộc kỹ thuật & lựa chọn (ĐÃ CHỐT cho MVP)

**Quyết định:** Dùng trọn bộ **OSM miễn phí, không API key** cho MVP; có thể nâng cấp lên
OSRM self-host / Mapbox / Google sau mà không phá vỡ kiến trúc.

- **Bản đồ (frontend):** `leaflet` + `react-leaflet` với tile **OpenStreetMap**.
- **Geocoding:** **Nominatim (OSM)** — lưu ý **rate-limit ~1 req/s**, bắt buộc đặt
  `User-Agent`, có **hàng đợi + cache** toạ độ trên job để không gọi lại.
- **Ma trận khoảng cách:** MVP dùng **Haversine** (đường chim bay) — nhanh, không phụ
  thuộc dịch vụ ngoài; polyline nối thẳng giữa các điểm. (Nâng cấp sau: OSRM cho khoảng
  cách/thời gian theo đường thực tế + `geometry` tuyến đường.)
- **Thuật toán tối ưu:** TSP với điểm xuất phát cố định — heuristic **nearest-neighbor +
  2-opt** (đủ tốt cho ≤ 25 điểm, không cần thư viện nặng).

## 9. Tiêu chí chấp nhận (acceptance criteria)

- AC-1: Tạo 5 job có địa chỉ hợp lệ trong cùng ngày cho 1 thợ → cả 5 hiện trên bản đồ đúng
  vị trí, đúng màu của thợ.
- AC-2: Bấm "Tối ưu lộ trình" → các điểm dừng được đánh số theo thứ tự mới và polyline nối
  liền; tổng km sau ≤ tổng km trước.
- AC-3: Bấm "Áp dụng" → giờ bắt đầu các job được cập nhật theo thứ tự, không chồng giờ, và
  phản ánh đúng trên màn hình Lịch.
- AC-4: Một job có địa chỉ sai/không geocode được → hiển thị trong danh sách kèm cảnh báo,
  không làm hỏng bản đồ; nhập toạ độ thủ công thì job lên bản đồ.
- AC-5: Kéo-thả đổi thứ tự thủ công → tổng km/thời gian cập nhật ngay.

## 10. Ngoài phạm vi (giai đoạn sau)
- Theo dõi GPS thời gian thực / ETA theo tình trạng giao thông.
- Tối ưu **đa thợ** (gán job cho thợ + tối ưu đồng thời) và **đa ngày**.
- Kéo marker trên bản đồ để chuyển job sang thợ khác.
- Ràng buộc kỹ năng/độ ưu tiên trong tối ưu (kết hợp với tính năng "Điều phối thông minh").

## 11. Quyết định đã chốt
1. **Điểm xuất phát**: ưu tiên **vị trí nhà từng thợ** (`homeLat/Lng`), **fallback depot
   chung** khi thợ chưa có toạ độ. → cấu hình được cho từng thợ.
2. **Dịch vụ bản đồ**: **OSM miễn phí** (Leaflet + Nominatim), không API key — xem mục 8.
3. **Khung giờ hẹn**: MVP **tối ưu thuần khoảng cách**, không khoá giờ hẹn; chỉ cảnh báo
   khi áp dụng làm lệch giờ (FR-14). Time window để giai đoạn sau (mục 10).
4. **Đơn vị & ngôn ngữ**: **km** + giao diện **tiếng Việt**.
