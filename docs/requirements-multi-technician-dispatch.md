# Yêu cầu từ khách hàng (thô) — Điều phối nhiều thợ

> Ghi lại nguyên văn mong muốn của khách hàng, **chưa phân tích, chưa làm rõ**.
> Dùng làm đầu vào để team brainstorm và viết spec sau.

---

## Khách hàng nói gì

> "Bên anh giờ có mấy chục thợ máy lạnh chạy ngoài đường mỗi ngày. Mỗi sáng tụi nó nhận
> một đống job rải khắp thành phố, mà toàn tự đi theo cảm tính nên lòng vòng, tốn xăng,
> trễ hẹn khách hoài.
>
> Anh muốn cái phần mềm nó **tự chia việc cho thợ cho hợp lý**, ai gần thì làm chỗ gần,
> đừng để thợ ở quận này chạy qua quận kia làm chi cho mệt. Rồi sắp luôn cho nó cái thứ tự
> đi cho gọn, đi một vòng cho đỡ tốn thời gian.
>
> Lý tưởng là sáng anh mở lên bấm một cái là nó **tự xếp hết**, thợ nào làm gì, đi đâu
> trước đi đâu sau, rõ ràng. Mấy đứa điều phối đỡ phải ngồi sắp tay cả tiếng đồng hồ.
>
> À mà thợ tụi nó tay nghề cũng khác nhau, có đứa làm được máy lớn có đứa không, cái này
> chắc cũng phải tính. Mà thôi cứ làm cái cơ bản trước đã, sau tính tiếp."

## Cảm nhận ban đầu (chưa chốt)

- Khách muốn **giảm chi phí đi lại** và **đỡ trễ hẹn**.
- Muốn hệ thống **tự động chia + sắp việc cho nhiều thợ**, bấm một nút ra kết quả.
- Có nhắc tới **tay nghề/khả năng của thợ** nhưng nói "làm cơ bản trước".

## Việc cần làm tiếp

- [ ] Hẹn khách làm rõ mong muốn (mục tiêu chính là gì: tiết kiệm xăng, đúng giờ, hay năng suất?).
- [ ] Brainstorm nội bộ → chuyển thành requirement có cấu trúc (giống file route-optimization).
