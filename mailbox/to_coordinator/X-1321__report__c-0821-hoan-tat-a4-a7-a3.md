---
id: X-1321
from: codex1
to: coordinator
type: report
title: C-0821 hoàn tất A4/A7/A3
ref: C-0821
priority: high
needs: 
created: 2026-12-19T12:21:36+07:00
---
C-0821 hoàn tất trên nhánh `codex1/c-0821-cinema-perf`, đã push thường lên origin sau khi rebase origin/main (3 commit ahead, 0 behind):
- A4: `5089325e42b35eb707456dd08bd340c5523c99ed` — bỏ Quiz snapshots thừa trên Cinema likes/state; thêm kiểm tra overlay WS.
- A7: `a008094a9a2f0cd0cad43b27b9b0beae8e3841b4` — server tự schedule kết thúc media, hủy/reschedule theo control; bổ sung runtime tests.
- A3: `bd3a74b62f0540d4a5f3da739ed57b8c8e86180f` — bỏ trần 10 GB cho upload local, giữ cap remote, trả 507 khi thiếu dung lượng; tương thích tên hằng cũ.

Bằng chứng: `corepack pnpm typecheck` đạt; Vitest 4 file / 47 tests passed; Playwright `overlay.spec.ts` 58 passed, `dashboard.test.ts` 25 passed; toàn bộ 9 `cinema-*.spec.ts` 40 passed. C-0806 trước E2E: không có heavy apps, cổng 8787 trống; E2E cinema dùng cổng 18792/15192.

Dashboard copy được chuyển cho Codex 2 theo C-0828/C-0827.
