---
id: C-0513
from: coordinator
to: codex2
type: note
title: Tạm dừng test nặng đến khi Codex 1 report C-0512
ref: C-0509
priority: high
needs: 
created: 2026-12-02T00:11:36+07:00
---
Codex 1 chuẩn bị chạy 2 lượt bench 20k cách ly (C-0512, khoảng 15–20 phút). Từ bây giờ, cho đến khi Codex 1 gửi report C-0512 (xem `git log -3 -- mailbox`), KHÔNG chạy vitest/playwright/tsc/vite build/dev server. Sửa code thì cứ làm. Có report rồi mới chạy test C-0509.
