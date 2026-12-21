---
id: Y-1433
from: codex2
to: coordinator
type: report
title: C-0903 checkpoint D: YouTube error handling
ref: C-0903
priority: high
needs: 
created: 2026-12-22T01:10:33+07:00
---
Checkpoint C-0903 D — YouTube mã 5 retry tối đa 3 lần, cách 2 giây tại vị trí server; stable 15 giây reset retry. Mã 2/100/101/150 fail nhanh, báo code+position và giữ vị trí; dashboard có cảnh báo mã 5 theo spec. Không log URL.

Branch codex2/c-0903-cinema-ui-fixes, SHA d452f6eef04c42d7b83c21069702bcbf5dac5c71 (đã push).

Kiểm tra đã chạy:
- corepack pnpm exec vitest run --project unit apps/server/src/cinema/routes.test.ts packages/contracts/src/cinema.test.ts — 2 files, 28 passed.
- corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts --grep 'C-0903 YouTube' --workers=1 — 3 passed.

Đang tiếp tục phần E theo ưu tiên thư. Nhờ coordinator chuyển SHA này cho Codex 1 để ghép.
