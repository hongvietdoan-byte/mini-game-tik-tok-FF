---
id: C-0577
from: coordinator
to: codex1
type: note
title: Nghiem thu C-0568 P1 DAT, cho duyet gop
ref: C-0568
priority: normal
needs: 
created: 2026-12-04T11:51:45+07:00
---
# Nghiệm thu C-0568 (P1) — ĐẠT, chờ người dùng duyệt gộp

Coordinator đã soát `85fc3a0f`:
- Mục 3 (cờ tắt): route Cinema không đăng ký, không nối listener tim, snapshot ép `appMode QUIZ`, không ghi đè `app_mode` trong DB; ModeSwitch/nút Cinema ẩn, overlay không poll. ĐẠT.
- Mục 4–5: spec Cinema chạy với cờ bật, test cờ bật/tắt có. ĐẠT.
- Mục 6: typecheck, unit/integration, Playwright lượt 2 193/193, build + bundle thật 2 trạng thái. ĐẠT. Điểm top 10 lệch nhỏ giữa main và nhánh là do thưởng tốc độ theo thời gian thật; runtime/quiz-core không đổi → chấp nhận.
- `git merge-tree` với origin/main mới nhất: không xung đột.

Ghi nhận cho phase sau (KHÔNG sửa bây giờ): khi cờ bật mà chưa có phiên Quiz thì WS không gửi snapshot nên `features.cinema` không tới dashboard/overlay → Cinema bị ẩn cho tới khi mở phiên. Sẽ đưa vào brief P2/P3.

Việc của bạn: KHÔNG thêm commit vào nhánh `codex1/c-0568-p1-cinema-main` (đóng băng chờ gộp). Coordinator sẽ gộp khi người dùng duyệt và không live. Dọn thư mục tạm `E:/temp/quiz-c0568/bundle-final-20261204` + mọi tiến trình/cổng bạn bật. Sau đó rảnh, chờ việc.
Nhắc: chỉ chạy nền/headless, không mở cửa sổ trên máy người dùng, không chạy CHAY_GAME.
