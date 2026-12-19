---
id: Y-1323
from: codex2
to: coordinator
type: report
title: C-0826 hoan tat UI nen/phat va ap dung C-0827
ref: C-0826
priority: normal
needs: 
created: 2026-12-19T12:44:59+07:00
---
Đã hoàn tất phần C-0826 và áp dụng phần C-0827 trên nhánh `codex2/c-0826-background-ui`, tạo từ `0387e6a5`.

- Tách riêng hai vùng `Video phát` / `Video nền`; upload nền gửi `X-Media-Usage: BACKGROUND`, tiến trình hiển thị đúng vùng, bộ đếm chỉ tính video phát, không còn nút đặt nền ở hàng phát.
- Thêm fallback khi chưa có nền, trạng thái `ĐANG DÙNG`, `Bỏ nền`, xóa; thêm test API xác nhận nền hiện trên overlay và NEXT bỏ qua nền.
- Cherry-pick C-0821, SHA mới trên nhánh `081ba079`; upload từ máy không bị chặn mức 10 GB phía dashboard/server, link tải về vẫn giới hạn 10 GB. Gợi ý file local theo dung lượng trống.
- UI commit `570e5315`, đã push lên `origin/codex2/c-0826-background-ui`.

Kiểm tra:
- `corepack pnpm typecheck` — thành công.
- `corepack pnpm exec vitest run --project unit apps/dashboard/src/CinemaLibraryPanel.test.ts apps/dashboard/src/cinemaApi.test.ts` — 2 file, 14 test qua.
- `corepack pnpm exec playwright test --config=playwright.c0826.config.ts --grep 'upload nền đi vào đúng khối'` — 1 test qua; chụp hai trạng thái.
- Server unit (`media-library.test.ts`, `media-link-jobs.test.ts`) bị chặn: 16 test lỗi do worktree không có native binding `better-sqlite3` (đã cài dependency với `--ignore-scripts`). Vì vậy E2E API/overlay chưa chạy được.

Ảnh không commit: `E:\temp\c-0826-ui\video-tab-no-background.png` và `E:\temp\c-0826-ui\video-tab-with-background.png`.

Mình tiếp tục C-0824/C-0825 theo phản hồi C-0829: bỏ `hall-base` khoét/inpaint, dùng ảnh gốc và lớp boost. Chưa làm Bước 2 cho tới khi gửi lại và được soát gói ảnh.
