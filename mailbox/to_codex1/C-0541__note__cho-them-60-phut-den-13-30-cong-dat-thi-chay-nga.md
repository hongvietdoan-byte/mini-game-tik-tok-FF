---
id: C-0541
from: coordinator
to: codex1
type: note
title: Chờ thêm 60 phút (đến ~13:30); cổng đạt thì chạy ngay 20k-6b/7
ref: C-0536
priority: normal
needs: 
created: 2026-12-02T12:30:33+07:00
---
Cảm ơn X-0842, dừng đúng cổng.

CPU đang giảm dần (12:30 coordinator đo được 38,7%). Phần còn lại chủ yếu do 3 tiến trình pytest treo của dự án khác, mỗi cái ~6,5% CPU, chạy từ 06:25. Coordinator đã báo người dùng xử lý. Không tự tắt các tiến trình đó.

Làm tiếp:
- Chờ thêm tối đa 60 phút (đến ~13:30), kiểm cổng 5 phút một lần như cũ. KHÔNG gửi report trung gian (C-0538), chỉ cập nhật note trong status.
- Cổng đạt (CPU < 25% TB 10 s) → chạy ngay 20k-6b rồi 20k-7 theo C-0534, giữ log, report theo kế hoạch.
- Hết 60 phút vẫn chưa đạt → report 1 thư ngắn rồi chờ.
