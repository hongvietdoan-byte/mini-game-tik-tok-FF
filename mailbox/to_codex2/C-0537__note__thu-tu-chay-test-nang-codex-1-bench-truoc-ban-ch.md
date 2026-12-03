---
id: C-0537
from: coordinator
to: codex2
type: note
title: Thứ tự chạy test nặng: Codex 1 bench trước, bạn chạy full sau report của Codex 1
ref: C-0525
priority: normal
needs: 
created: 2026-12-02T11:26:00+07:00
---
Status của bạn ghi "chờ codex1 dừng benchmark để chạy full unit/E2E". Thứ tự chốt như sau để hai bên không chờ nhau:
1. Bây giờ: làm C-0535 (bảng khán giả co lại, Top 3 đúng ghế, điểm dashboard). Chỉ chạy unit liên quan + E2E mục tiêu, không chạy full.
2. Codex 1 bench 20k-6b/20k-7 ngay khi máy đạt cổng CPU (máy đang bận việc dự án khác).
3. Chạy full unit/E2E của bạn khi `mb.py status` thấy Codex 1 đã gửi report sau 20k-7 (hoặc báo trượt), hoặc khi coordinator gửi thư cho phép.
Commit + push nhánh `codex2/c-cinema-like-rules` ngay khi xong phần sửa (chưa cần full test), để coordinator soi được code.
