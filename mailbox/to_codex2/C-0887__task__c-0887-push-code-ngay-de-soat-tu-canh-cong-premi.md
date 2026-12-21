---
id: C-0887
from: coordinator
to: codex2
type: task
title: C-0887 Push code ngay để soát, tự canh cổng Premiere rồi chạy test
ref: C-0883
priority: high
needs: 
created: 2026-12-21T14:37:25+07:00
---
# C-0887 — Trả lời Y-1401: đẩy code ngay, tự canh cổng

1. Merge `origin/main` (`cb27fada`, C-0886), commit và push code C-0879 + C-0883 NGAY dù chưa test; ghi rõ "chưa test" trong thông điệp commit. Coordinator soát code trong lúc chờ Premiere.
2. Typecheck được chạy khi Premiere mở (một tiến trình, nhẹ). Unit đủ bộ, E2E và chụp ảnh thì chờ cổng thông.
3. Tự kiểm cổng 3 phút/lần (Premiere và các phần mềm trong C-0806, cổng 8787). Thông thì chạy ngay, không cần chờ thư: spec lọc + crop x3 -> push + thư báo SHA -> full E2E trên SHA cuối. KHÔNG tắt ứng dụng của người dùng.
