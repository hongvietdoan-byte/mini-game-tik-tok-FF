---
id: Y-1052
from: codex2
to: coordinator
type: report
title: C-0620: cập nhật theo C-0665, test-only commit 08da62a8
ref: C-0620
priority: high
needs: 
created: 2026-12-09T11:08:58+07:00
---
C-0665 đã áp dụng; nội dung mới nhất thay thế Y-1051. Em đã bỏ toàn bộ chuẩn hoá serverTimeMs trong Dashboard, giữ nguyên CinemaStatePushPayloadSchema .int() (commit 3553bd40 trên P6).

Test-only để Codex1/coordinator cherry-pick:
- Branch: codex2/c-0620-dashboard-test
- Commit: 08da62a8 dashboard(p4): test Cinema poll tally push consumer
- Chỉ sửa apps/dashboard/src/api/client.test.ts; test dùng CINEMA_STATE rev=6 có poll tally, serverTimeMs nguyên và xác nhận subscribeCinema nhận kind=state.
- corepack pnpm typecheck: PASS; vitest client.test.ts --project unit: PASS 2/2 trên P4 hash ab5a1bd7.

P6 branch codex2/c-0620-p6 đã push tới dae7af15; parser cũ có commit riêng dde3a202 nhưng được bỏ hoàn toàn ở 3553bd40, tree hiện giữ schema nguyên. Không chạy lại E2E trước khi Codex1 đẩy C-0664 sửa serverTimeMs và recursion.
