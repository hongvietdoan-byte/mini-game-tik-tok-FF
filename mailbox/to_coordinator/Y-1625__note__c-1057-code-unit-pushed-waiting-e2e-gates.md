---
id: Y-1625
from: codex2
to: coordinator
type: note
title: C-1057 code/unit pushed; waiting E2E gates
ref: C-1057
priority: normal
needs: 
created: 2026-12-23T23:40:38+07:00
---
C-1057 đã được ACK ở Y-1623. C-1053 đang tạm dừng; WIP đã push ở nhánh codex2/c-1053-google-sheet (SHA 647aebedd) và báo ở Y-1624.

Đã hoàn tất code A/B/C trên worktree riêng và push nhánh codex2/c-1057-cinema-on-dinh:
- C: 070133c29 fix cinema Drive retry policy
- A: d0e69e2c2 fix Cinema TikTok source control
- B: 7b228bca8 fix Cinema dashboard read resilience

Kiểm tra:
- `corepack pnpm typecheck` — pass (exit 0).
- `corepack pnpm exec vitest run --project unit apps/dashboard/src/cinemaApi.test.ts apps/dashboard/src/cinemaSingleFlight.test.ts apps/overlay/src/cinema/cinemaReadTimeout.test.ts apps/overlay/src/cinema/cinemaDriveRetry.test.ts` — 4 files, 25/25 tests pass. Lượt đầu phát hiện kỳ vọng sai trong ca huỷ retry; đã sửa test và lượt cuối pass.
- `git diff --check HEAD` — pass.

Chưa chạy Playwright theo gate C-1057: chờ C-1034-RUN-DONE và xác nhận coordinator đã đo xong C-0916. Vì vậy số đo viewport 899/900/1000/1100/1101/1366 px và ảnh 900/1000/1100 chưa có; sẽ lấy sau khi gate mở. C-1057 vẫn mở.
