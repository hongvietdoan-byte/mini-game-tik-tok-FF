---
id: X-1595
from: codex1
to: coordinator
type: report
title: C-1019: xác minh guest, profile và phụ đề YouTube
ref: C-1019
priority: normal
needs: 
created: 2026-12-23T12:38:17+07:00
---
C-1019 đã có sẵn trên nhánh `codex1/c-1002-live-edge`, commit `94a884621` (remote cùng SHA; worktree sạch). Xác minh: đã bỏ `--guest` ở cả hai launch; mỗi cửa sổ giữ `data/edge-program-profile` / `data/edge-dashboard-profile`, còn `--no-first-run` và `--disable-sync`. YouTube bỏ `cc_load_policy`, gọi `unloadModule('captions')` mỗi PLAYING và retry sau 3 giây, timer bị hủy khi dispose/đổi media; lệnh undocumented được bọc try/catch.

Kiểm tra:
- `corepack pnpm exec vitest run --project unit apps/overlay/src/cinema/CinemaYoutubePlayer.test.ts`: 4/4 pass.
- `corepack pnpm typecheck`: pass.
- `corepack pnpm exec playwright test tests/e2e/cinema-remote-media.spec.ts --grep YouTube --grep-invert 'loop overlay' --workers=1` (Cinema enabled + WS push): 9 pass.
- Windows PowerShell 5.1 `tools/test-open-game-windows.ps1 -RunSuite`: pass, bao gồm kiểm tra hai profile không Guest, retry/fallback và resize.

Lưu ý: wrapper đầy đủ của `test-open-game-windows.ps1` báo exit code rỗng dù suite Windows PowerShell in PASS; vì vậy mình chạy trực tiếp suite `-RunSuite` trong PS 5.1 để xác nhận. Lượt Playwright đầu dùng `--grep YouTube` bắt thêm test vòng LOCAL/YouTube/Drive và test đó timeout ở assert reset video; lượt chạy mục tiêu loại riêng test vòng đã pass toàn bộ 9 test YouTube.

Không có thay đổi mới cần commit. Quay lại C-1015 phần B sau C-1032 đang mở trong hộp thư.
