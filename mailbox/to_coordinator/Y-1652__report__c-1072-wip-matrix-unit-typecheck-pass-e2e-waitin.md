---
id: Y-1652
from: codex2
to: coordinator
type: report
title: C-1072 WIP: matrix, unit/typecheck pass; E2E waiting
ref: C-1072
priority: normal
needs: 
created: 2026-12-24T07:54:33+07:00
---
C-1072 WIP đã commit/push trên `codex2/c-1072-video-an` @ `906369069` (base `c2f8ffeb6`). Giữ player gắn khi view bị ẩn; LOCAL/DRIVE pause qua sync effect và bỏ seek lúc ẩn, YOUTUBE nhận `playbackSuppressed`, pause và bỏ seek lặp. Khi hiện lại, lần sync đầu căn theo server clock rồi phát.

Kiểm tra:
- `corepack pnpm install --frozen-lockfile` — thành công, lockfile giữ nguyên.
- `corepack pnpm exec vitest run --project unit apps/overlay/src/cinema/cinemaViewState.test.ts` — **1 file, 7/7 tests pass**; test phủ media LOADING/PLAYING/PAUSED/ENDED × poll IDLE/OPEN FULL/OPEN COMPACT/RESULT × LOCAL/YOUTUBE/DRIVE.
- `corepack pnpm typecheck` — pass.
- `git diff --check` — pass trước commit.

E2E CHƯA chạy; đang chờ coordinator báo giờ máy theo C-1072. Chưa đánh dấu task done.
