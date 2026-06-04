# Yêu cầu: Cập nhật trạng thái công việc ngay trên bản đồ

> Đề xuất nghiệp vụ từ phía vận hành, **chưa phân tích kỹ thuật**.
> Dùng làm đầu vào để team brainstorm và viết spec sau.
>
> **Liên quan:** mở rộng màn hình **Bản đồ** hiện có (tab Bản đồ + panel lộ trình),
> xem [requirements-multi-technician-dispatch.md](./requirements-multi-technician-dispatch.md).

---

## Hiện trạng

Điều phối viên đang phải thao tác thủ công qua nhiều bước để cập nhật trạng thái
công việc: chuyển đổi giữa các tab (Bản đồ → Lịch), tìm đúng job, mở dialog và xác
nhận cập nhật. Quy trình này làm gián đoạn việc giám sát lộ trình thời gian thực,
gây tốn thời gian và dễ dẫn đến sai sót trong việc quản lý tiến độ trong ngày.

## Giải pháp đề xuất

Cho phép điều phối viên cập nhật trạng thái công việc (đánh dấu **"Đã hoàn thành"**)
**trực tiếp trên bảng điều hướng (panel lộ trình) tại giao diện bản đồ**, không cần
rời màn hình giám sát.

## Lợi ích kinh doanh

- **Tăng hiệu suất làm việc:** giảm đáng kể thao tác dư thừa cho điều phối viên,
  cho phép tập trung tối đa vào giám sát và xử lý các vấn đề phát sinh trên lộ trình.
- **Cập nhật dữ liệu thời gian thực:** bản đồ phản ánh chính xác trạng thái thực tế
  của công việc ngay khi thao tác được thực hiện, giúp điều phối nhạy bén hơn.
- **Trải nghiệm người dùng tập trung:** toàn bộ việc giám sát thực hiện tại một nơi
  duy nhất, không phải chuyển đổi ngữ cảnh liên tục.

## Kết luận

Tinh chỉnh này không chỉ tiết kiệm thời gian vận hành hàng ngày mà còn nâng cao chất
lượng quản lý lộ trình, đảm bảo dữ liệu luôn được cập nhật sát với thực tế hiện trường.

---

## Checklist cơ bản (để brainstorm, chưa phải spec)

- [ ] Cập nhật trạng thái ở đâu: nút trên **từng điểm dừng** trong panel, trong **popup marker**, hay cả hai?
- [ ] Chỉ cho phép đánh dấu "Đã hoàn thành" hay đổi được **mọi trạng thái** (đang làm / huỷ…)?
- [ ] Job đã hoàn thành hiển thị thế nào trên bản đồ (mờ đi, đổi icon ✓, bỏ khỏi lộ trình còn lại)?
- [ ] Tổng km / ETA có **tính lại** khi một job hoàn thành không (lộ trình chỉ còn các điểm chưa làm)?
- [ ] Có cần **hoàn tác (undo)** khi bấm nhầm không?
- [ ] Quyền hạn: chỉ điều phối viên hay kỹ thuật viên cũng được tự cập nhật?
- [ ] Đồng bộ với màn hình Lịch: đổi trạng thái trên bản đồ phải thấy ngay ở Lịch (và ngược lại).
