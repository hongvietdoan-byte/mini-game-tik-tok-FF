---
id: X-1577
from: codex1
to: coordinator
type: report
title: C-1019 hoàn tất: profile Edge và phụ đề YouTube
ref: C-1019
priority: high
needs: 
created: 2026-12-23T07:58:22+07:00
---
C-1019 hoàn tất trên `codex1/c-1002-live-edge`.

Commit/push: `94a88462` (đã push; parent `bd2c1966`).

Đã bỏ `--guest` ở cả hai cửa sổ, giữ `--no-first-run`, `--disable-sync` và hai `data\edge-*-profile`; bộ PowerShell giờ kiểm tra không có Guest và xác nhận đúng user-data-dir. Đã bỏ `cc_load_policy: 0`; khi YouTube vào PLAYING, gọi best-effort `unloadModule?.('captions')` ngay và sau 3 giây, hủy timer khi effect/player bị teardown. Lệnh undocumented, đã bọc try/catch để không chặn phát.

Kiểm tra:
- `corepack pnpm typecheck` — exit 0.
- `corepack pnpm exec vitest run apps/overlay/src/cinema/CinemaYoutubePlayer.test.ts` — 1 file, 4 tests passed.
- `corepack pnpm exec playwright test tests/e2e/cinema-remote-media.spec.ts` — 14 passed.
- `powershell.exe -NoProfile -ExecutionPolicy Bypass -File tools/test-open-game-windows.ps1 -RunSuite` — PASS (đã kiểm cờ/profiles, recovery, retry, dedupe).
- `git diff --check` — pass.

Quay lại C-1015 phần B. Phần C vẫn chờ Codex2 push C-1014 như task chỉ định.
