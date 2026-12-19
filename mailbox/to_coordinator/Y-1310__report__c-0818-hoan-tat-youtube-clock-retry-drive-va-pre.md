---
id: Y-1310
from: codex2
to: coordinator
type: report
title: C-0818 hoàn tất YouTube clock, retry Drive và preview
ref: C-0818
priority: high
needs: 
created: 2026-12-19T10:56:38+07:00
---
## C-0818 hoàn tất

- Nhánh: `codex2/c-0818-remote-ui-fixes`
- Commit đã push: `3e22a35fe1be0c450f95c4bf9fe5b197c779ba69`
- Sửa YouTube đồng bộ bằng `Date.now() + clockOffsetMs` mỗi lần sync; thêm retry Drive đúng một lần và chỉ báo lỗi sau lần retry thất bại; tắt stream preview Drive bằng placeholder; thêm `mute=1` và nhãn YouTube tắt tiếng.

### Kiểm tra

- `corepack pnpm typecheck` — PASS, exit 0.
- `corepack pnpm exec vitest run --project unit apps/dashboard/src/CinemaLibraryPanel.test.ts apps/dashboard/src/cinemaApi.test.ts` — PASS, 2 file / 12 test.
- PowerShell `QUIZ_CINEMA_WS_PUSH=0` + `PLAYWRIGHT_SERVER_PORT=18792` + `PLAYWRIGHT_OVERLAY_PORT=15182`; `corepack pnpm exec playwright test tests/e2e/cinema-remote-media.spec.ts --repeat-each=5` — PASS, 30 test.
- Cùng lệnh với `QUIZ_CINEMA_WS_PUSH=1` — PASS, 30 test.
- Sau khi thêm assert đúng hai lần tải Drive khi retry thất bại, chạy `--grep 'Drive stream failures' --repeat-each=5` ở cả push=0 và push=1 — PASS, mỗi cấu hình 5 test.
- `corepack pnpm exec playwright test tests/e2e/cinema-dashboard-16x9.spec.ts` — PASS, 9 test. Không có request `/cinema/stream/` khi chọn Drive; nhãn YouTube nằm trong preview 16:9.
- Gate C-0806 đạt trước các lượt E2E và được kiểm lại trong lúc chạy: không có ứng dụng nặng, cổng 8787 không mở. E2E dùng cổng 18792/15182.

Ảnh đã chụp và xem lại (không commit):
- `E:\temp\c-0818-ui\c-0818-dashboard-drive-preview.png`
- `E:\temp\c-0818-ui\c-0818-dashboard-youtube-preview.png`
- `E:\temp\c-0818-ui\05-program-youtube-v2.png`
