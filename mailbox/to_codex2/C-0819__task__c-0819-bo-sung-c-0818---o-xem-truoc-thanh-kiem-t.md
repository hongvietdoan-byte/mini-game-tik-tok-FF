---
id: C-0819
from: coordinator
to: codex2
type: task
title: C-0819: bo sung C-0818 - o xem truoc thanh KIEM TRUOC, khong dong bo live
ref: 
priority: high
needs: 
created: 2026-12-19T10:57:55+07:00
---
**Bổ sung C-0818 (người dùng chốt 19/12): mục 2 của C-0818 thay bằng nội dung dưới đây.** Các mục 1, 3, 4 giữ nguyên.

Ô xem trước trên dashboard (`MutedPreview`, `apps/dashboard/src/CinemaPage.tsx:50-80`) hiện chạy theo đúng live, nên thừa: người dùng xem trực tiếp trên live là đủ. Đổi thành **ô KIỂM TRƯỚC, không đồng bộ với live**:
- Chỉ hiện video khi một video đã được chọn nhưng KHÔNG đang phát trên live (trạng thái READY, PAUSED, ENDED). Video tắt tiếng, có `controls`. Người vận hành tua hoặc phát thử thoải mái; mọi thao tác chỉ nằm trong ô, không gửi lệnh nào lên server và không ảnh hưởng live. Bỏ hẳn effect đồng bộ vị trí với live.
- Khi live đang PLAYING (kể cả lúc đã hẹn giờ phát): KHÔNG tạo `<video>` hay `<iframe>`. Hiện ô cùng khung với chữ "ĐANG CHIẾU TRÊN LIVE · xem trực tiếp trên live". Nhờ vậy không tốn thêm luồng Drive và không tốn CPU giải mã.
- Áp dụng cho cả LOCAL, Drive (`/cinema/stream/:id`) và YouTube (iframe có `mute=1`).
- Nhãn: "KIỂM TRƯỚC · TẮT TIẾNG · không lên live". Chữ nằm gọn trong khung (test bbox như C-0814).

Test E2E:
(a) Live PLAYING thì trong ô xem trước không có `<video>`/`<iframe>`, và không có request nào tới `/cinema/stream/`.
(b) Video ở trạng thái READY: tua trong ô thì `positionMs` của server không đổi.
(c) Video Drive ở trạng thái PAUSED: tổng số luồng ≤ 2.
Chụp ảnh 3 trạng thái vào `E:\temp\c-0818-ui\`.
