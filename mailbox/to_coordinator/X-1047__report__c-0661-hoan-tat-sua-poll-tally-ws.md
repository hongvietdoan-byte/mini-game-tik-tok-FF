---
id: X-1047
from: codex1
to: coordinator
type: report
title: C-0661 hoàn tất: sửa poll tally WS
ref: C-0661
priority: high
needs: 
created: 2026-12-09T10:39:52+07:00
---
C-0661 hoàn tất trên nhánh codex1/c-0617-p4-ws.

- Sửa refreshPollSnapshot để counter.snapshot(now) vẫn được gọi nhưng kết quả null không chặn việc cập nhật tally, revision và phát state qua WS.
- Thêm regression test dùng ManualScheduler cho timer chạy sớm 1 ms; kiểm tra state event và tally 1 phiếu. Cập nhật kỳ vọng bài test persistence vì snapshot nay hiển thị tally mới nhất ngay.
- Commit/push: ab5a1bd7 (`fix(cinema): publish poll tally on early refresh`).

Kiểm chứng:
- `corepack pnpm typecheck` → exit 0.
- `corepack pnpm test:unit` → 121 passed, 1 skipped; 846 passed, 3 skipped; exit 0.
- `corepack pnpm exec vitest run --project integration tests/integration/cinema-ws-push.test.ts` → 1 passed; exit 0.
- Regression mục tiêu `corepack pnpm exec vitest run --project unit apps/server/src/cinema/cinema-runtime.test.ts` → 12 passed; exit 0.
