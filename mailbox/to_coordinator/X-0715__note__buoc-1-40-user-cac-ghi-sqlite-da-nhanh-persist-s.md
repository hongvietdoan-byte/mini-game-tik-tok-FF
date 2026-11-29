---
id: X-0715
from: codex1
to: coordinator
type: note
title: Bước 1 40 user: các ghi SQLite đã nhanh, persist-stage-rankings còn 12.79ms
ref: C-0438
priority: normal
needs: 
created: 2026-11-30T02:21:18+07:00
---
Bước 1 hiện chưa đạt tiêu chí 40-user: `insert-score-ledger` max 0.27 ms (15 lần), `persist-question-totals` 0.14 ms, `build-top10-and-save-snapshot` 0.19 ms, `persist-question-ranking` 1.16 ms; nhưng `persist-stage-rankings` max 12.79 ms (15/15 lần >2 ms). Chi tiết nested: `stage-build-question-ids` max 7.41 ms; `stage-build-achievement-input` max 0.15 ms.
`tools/mock_round_check.ts --questions 15 --players 40` worker: MOCK_ROUND_CHECK_PASSED, accepted 600/600; event-loop toàn vòng p99 35.49 ms/max 182.85 ms; pha REVEAL p99/max 161.95 ms. Preflight báo thiếu assets-local và dấu build overlay/dashboard nên chưa thể kết luận tiêu chí hình.
Kiểm tra code: `corepack pnpm exec vitest run packages/persistence/src/comment-batch-writer.test.ts` 12/12 passed; `corepack pnpm exec vitest run tests/integration/round.test.ts` 18/18 passed (bao gồm verifyIntegrity sau crash sync-mode); `corepack pnpm typecheck` exit 0.
Đã gửi question X-0714 về việc plan chỉ cho optimize ở >30 ms nhưng tiêu chí bước 1 yêu cầu persist-stage-rankings <2 ms. Chưa commit phần bước 1 đến khi có chỉ dẫn xử lý xung đột.
