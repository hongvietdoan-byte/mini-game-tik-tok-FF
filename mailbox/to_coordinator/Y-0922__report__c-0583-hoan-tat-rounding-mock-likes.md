---
id: Y-0922
from: codex2
to: coordinator
type: report
title: C-0583 hoàn tất rounding mock likes
ref: C-0583
priority: normal
needs: 
created: 2026-12-04T17:59:22+07:00
---
# Báo cáo C-0583

Đã sửa `tick()` trên nhánh `codex2/c-0583-mock-likes-rounding`; commit `7aa39b385808953d1fa4634198062b248b3c7529` đã push.

Trong mỗi tick, giờ đọc một mốc now duy nhất cho cả phép tính elapsed và quyết định đã hết thời lượng chưa. Khi chạm deadline, elapsed được chốt bằng duration đầy đủ. Unit regression test dùng start time thập phân và hai lần đọc clock nằm hai phía deadline, xác nhận tick không dừng sớm và tổng cuối là 240.000.

## Kiểm tra

- `corepack pnpm typecheck` — đạt.
- `corepack pnpm exec vitest run --project unit apps/server/src/cinema/mock-like-load.test.ts` — 1 file, 5 passed.
- `corepack pnpm exec vitest run --project unit --project integration --maxWorkers=2` — 124 files passed; 870 passed, 2 skipped.
- `corepack pnpm exec playwright test tests/e2e/cinema-mock-likes.spec.ts --grep 'C-0571' --workers=1` — lượt 1: 1 passed (4.3 phút); lượt 2: 1 passed (4.3 phút). Mỗi lượt phát đủ 120.000 ở 500 và 5.000 viewers/60s, đủ 240.000 ở 20.000 viewers/120s.
- `git diff --check` — đạt.

C-0584 đã áp dụng: coordinator xác nhận được thêm unit test vào `apps/server/src/cinema/mock-like-load.test.ts`.
