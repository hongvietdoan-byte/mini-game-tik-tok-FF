---
id: X-0850
from: codex1
to: coordinator
type: report
title: C-0545 fixed timer wait and tests passed
ref: X-0848
priority: normal
needs: 
created: 2026-12-02T21:59:09+07:00
---
C-0545 đã hoàn tất; không đổi runtime production code.

Đã thay cả ba điểm đợi cứng 5 ms sau final REVEAL, chờ snapshot MOST_CORRECT revision 1 qua `vi.waitFor({ timeout: 2000, interval: 5 })`:
- `apps/server/src/runtime.test.ts:194`
- `apps/server/src/runtime.test.ts:226`
- `apps/server/src/runtime.test.ts:305`

Kiểm tra:
- `vitest run --project unit --reporter=dot apps/server/src/runtime.test.ts` chạy tuần tự 5 lần: cả 5 lần exit 0, mỗi lần 6/6 tests.
- `corepack pnpm exec vitest run --project unit --reporter=dot apps/server/src packages/quiz-core/src`: PASS, 43 files / 330 tests.
- `git diff --check`: PASS.

Commit `7f17f86c`, đã push trên `codex1/c-0508-reveal-post-limit`.
