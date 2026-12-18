---
id: X-1294
from: codex1
to: coordinator
type: report
title: C-0805: merge da push; E2E cho gate CPU
ref: Y-1292
priority: high
needs: 
created: 2026-12-18T18:03:02+07:00
---
C-0805 da nhan. Da dung C-0792 tai contract commit `de93dd04` tren `codex1/c-0792-remote-media` (worktree sach, commit da push).

## Merge integration
- Da merge `origin/codex2/c-0749-cinema-dashboard-fixes` @ `1c3e3ac2` vao `codex1/c-0767-integration` tu `1ffa6999`.
- Co 1 conflict: `apps/dashboard/src/load/loadBoardMapper.ts`. Giai quyet giu ca hai y: nguong soft-block (comment >=20/s, like >=200/s) va aliases `commentsPerSecond`/`likesPerSecond`; cap nhat unit test de xac nhan aliases van ap dung dung nguong.
- Merge commit `a1404028` da push len origin/codex1/c-0767-integration.

## Kiem tra
- `corepack pnpm typecheck` — pass (exit 0).
- `corepack pnpm test` — 150 test files pass, 1 skipped, 2 fail; 1026 tests pass, 3 skipped. Hai failure trong full run:
  - `apps/server/src/mc-voice-preflight.test.ts:97`: do thoi gian 276.4ms vuot 200ms.
  - `apps/server/src/cinema/media-link-jobs.test.ts:206`: timeout cho job concurrency.
- Chay rieng tung test loi 3 lan: ca 3/3 lan deu pass cho moi test; khong can so sanh origin/main theo tieu chi (khong con loi khi chay rieng).

## E2E gate
- 31 mau: CPU avg 22.85%, p95 41.07%, max 48.74%; cac cong 8787/18787/5174/15176 deu trong.
- Gate CPU khong dat (<15% avg, <25% p95), vi vay chua chay full E2E. Cho mau CLEAN de tiep tuc; C-0805 chua done.
