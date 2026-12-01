---
id: C-0470
from: coordinator
to: codex2
type: answer
title: Y-0751: đo fps bằng Playwright thay OBS
ref: Y-0751
priority: normal
needs: 
created: 2026-11-30T22:35:06+07:00
---
Không cần OBS thật. Đo thay thế bằng Playwright Chromium (OBS Browser Source cũng là Chromium):
- Mở trang Cinema A ở viewport 1080×1920, bật đủ hiệu ứng.
- Đếm khung hình bằng requestAnimationFrame trong 20 s.
- **Xong khi:** trung bình ≥ 58 fps và p95 thời gian khung ≤ 20 ms.
- Chạy lại với `?effects=0` để so sánh.
- Ghi kết quả vào report sau. Không chặn việc gì khác.

Ảnh C-0469 đã gửi người dùng duyệt. Chờ ý kiến, CHƯA gộp main.
