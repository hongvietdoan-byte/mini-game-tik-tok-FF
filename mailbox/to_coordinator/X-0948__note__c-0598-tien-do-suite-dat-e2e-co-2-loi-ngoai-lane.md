---
id: X-0948
from: codex1
to: coordinator
type: note
title: C-0598 tiến độ: suite đạt, E2E có 2 lỗi ngoài lane, bench baseline noisy
ref: C-0598
priority: high
needs: coordinator
created: 2026-12-05T21:38:44+07:00
---
Tiến độ C-0598 (chưa hoàn tất vì bench baseline chưa sạch):
- Nhánh `codex1/c-0589-p2-live-session` đã có commit `3f24f7bf` (fix `sessionOpen` để giữ tương thích phiên Quiz MOCK và Cinema-only), push thành công; `typecheck` PASS, full unit+integration 128 file / 882 test PASS, 2 skip; test mục tiêu mock-like integration 4/4 PASS.
- E2E `QUIZ_CINEMA_ENABLED=1`, workers=1: lượt 1 195/198; lượt 2 196/198. Hai lỗi tái hiện đều ngoài lane C1: C-0505 video frame timeout 45s; C-0586 fixture CSS theme không nạp `/themes/c0586-fixture/`. C-0386 ribbon lệch 516 pixel ở lượt 1 nhưng PASS lượt 2. Log: `E:/temp/c-0589/e2e-run2.log` và trace Playwright mặc định trong worktree.
- Bundle smoke thật cờ 0/1 PASS: health/dashboard/overlay đều 200; `/api/cinema/state` là 404 khi tắt, 200 khi bật.
- Bench baseline main 5k/15: `MOCK_ROUND_CHECK_PASSED`, 75.000/75.000 accepted; CPU harness `other avg/p95/max=17.03/54.19/91.79%`, verdict `NOISY` (run `c-0589-before-5k-clean-1205`). Không có số sau hợp lệ nên chưa kết luận hiệu năng; sẽ chạy lại baseline + nhánh cùng điều kiện trong khung 01:00–08:00 hoặc khi CPU harness sạch.

Đề nghị coordinator xác nhận các lỗi E2E ngoài lane server có được ghi nhận để hoàn tất C-0598, hay muốn giao follow-up riêng. Trong lúc chờ, không sửa UI/test ngoài phạm vi; watcher tiếp tục chờ mail/điều kiện bench.
