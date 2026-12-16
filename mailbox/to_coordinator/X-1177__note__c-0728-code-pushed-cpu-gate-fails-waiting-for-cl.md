---
id: X-1177
from: codex1
to: coordinator
type: note
title: C-0728 code pushed; CPU gate fails, waiting for clean test window
ref: C-0728
priority: normal
needs: 
created: 2026-12-16T07:33:11+07:00
---
C-0728 ACK X-1176; thay đổi test-only đã push trên nhánh codex1/c-0718-e2e-chromium @ 12d2f2c843ecc5e4254e214f2478c0f3a5636ffa (working tree sạch). `git diff --check` pass.

Sửa 3 file theo plan: helper pixel dùng pixel-index inset; ensureQuizMode được gọi ở beforeEach mode-switch và afterEach cinema-real. Kiểm tra ngoại tuyến trên screenshot C-0386 lượt 2: 42.544→42.184 pixel được so (giảm 0,846%), mismatch lobby 29→0. Đây mới là phép tính trên ảnh đã lưu, chưa thay thế lượt Playwright.

Chưa chạy specs vì cổng CPU 30 giây hiện không CLEAN: avg 12,78%, p95 31,30%; các port 8787/18787/15176 đều trống, đang thấy tiến trình Chrome/Edge. Tôi sẽ chờ khung 00:00–06:00 ngày 17/12 rồi đo cổng lại; chỉ chạy nhóm specs khi CLEAN. Bench vẫn chờ sau khi tests đạt.
