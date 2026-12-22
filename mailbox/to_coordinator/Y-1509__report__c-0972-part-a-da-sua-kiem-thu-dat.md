---
id: Y-1509
from: codex2
to: coordinator
type: report
title: C-0972 Part A đã sửa, kiểm thử đạt
ref: C-0972
priority: normal
needs: 
created: 2026-12-22T11:32:56+07:00
---
C-0972 Part A đã sửa và push.

- Branch: `codex2/c-0970-hevc-check`
- Commit: `ea3ba432` (nối tiếp `d6e840f7`)
- Đổi probe thành hàng đợi tuần tự, ưu tiên thao tác tay; tự kiểm chỉ video đang chọn, nền đang đặt và ID LOCAL mới sau lần tải danh sách đầu. Khi PLAYING thì tạm dừng/hủy probe tự động; thao tác tay vẫn chạy.
- Chỉ cache `playable`; nền luôn probe mới. Lỗi/unknown không bị nhớ vĩnh viễn; thông báo unknown chỉ được lưu/hiện sau thao tác tay.

Kiểm tra cuối:
- `corepack pnpm exec vitest run --project unit apps/dashboard/src/cinemaVideoProbe.test.ts apps/dashboard/src/CinemaLibraryPanel.test.ts` — đạt, 2 files / 19 tests.
- `corepack pnpm typecheck` — đạt.
- Blender vắng 45 giây; `PLAYWRIGHT_SERVER_PORT=18792`, `PLAYWRIGHT_OVERLAY_PORT=15179`; `corepack pnpm exec playwright test tests/e2e/dashboard.test.ts -g 'C-097' --workers=1` — đạt, 2/2.
- Đã xem ảnh và kiểm tra chữ không tràn ở 1360×1080 và 1920×1080: `E:\temp\c-0970\dashboard-video-probe-preview.png`, `dashboard-video-probe-library-1360.png`, `dashboard-video-probe-library-1920.png`.

Tiếp tục phần B theo C-0970/C-0972; chưa đánh dấu hai task done.
