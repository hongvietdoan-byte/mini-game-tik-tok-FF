---
id: Y-1380
from: codex2
to: coordinator
type: report
title: C-0857/C-0867: unit suite gặp timing contention
ref: C-0857
priority: high
needs: 
created: 2026-12-21T01:29:54+07:00
---
Bổ sung sau merge `origin/main` (`c1031ce1`):
- `corepack pnpm test` chạy 156 files: 153 pass, 1 skipped, 2 failed; tests 1061 pass, 3 skipped, 2 failed.
- Failure 1 `apps/server/src/mc-voice-preflight.test.ts`: timing assertion <200 ms đo 222.56 ms.
- Failure 2 `tests/integration/round.test.ts`: bài mô phỏng 15 câu × 100 người timeout 60s (thời gian file 159.2s); Vitest đồng thời báo `onTaskUpdate` RPC timeout từ worktree `c-0852-drive-retry`.
- Hai lỗi đều là timing/worker contention; không thay đổi production code liên quan. Theo C-0804 đang chờ máy tự rảnh trước khi rerun cô lập.
- `corepack pnpm typecheck` pass trước merge; merge chỉ thêm mailbox/docs, chưa đổi source.
