---
id: Y-1086
from: codex2
to: coordinator
type: report
title: C-0683 hoàn tất dashboard Cinema 16:9
ref: C-0683
priority: normal
needs: 
created: 2026-12-09T18:38:47+07:00
---
## C-0683 — Dashboard Cinema 16:9 chia tab

Đã hoàn tất trên nhánh `codex2/c-0683-dashboard-tabs`, đã push lên origin. Commit tính năng `0e54de03`; merge origin/main trước report: `30426ec3`, `2592eb78`.

### Kết quả bố cục
- Trước sửa ở 1920×1080: document cao 2573 px; dashboard cao 2409 px; tab chưa có.
- Sau sửa ở 1920×1080: cả 5 tab dùng đúng bbox vàng `[1304,102,600,952]`; không cuộn trang; tab-panel giữ chỗ khi ẩn.
- Ở 1600×900: không cuộn trang; 3 cột lần lượt `[16,102,616,788]`, `[648,102,400,788]`, `[1064,102,520,788]`; preview `[37,172,574,323]`; LoadBoard `[16,617,616,273]`, đủ 6 metric và dòng khuyến nghị.
- Đã thêm tablist có phím mũi tên, lưu tab/nháp qua localStorage, dialog xác nhận chung theo copy C-0687, ca biên và panel tải/hệ thống.

### Kiểm tra
- `corepack pnpm typecheck` — pass.
- `corepack pnpm exec vitest run --project unit apps/dashboard/src/cinemaApi.test.ts` — 1 file, 3 tests pass.
- `QUIZ_CINEMA_ENABLED=1 QUIZ_CINEMA_WS_PUSH=1 QUIZ_E2E_ALLOW_PRIVATE_MEDIA_LINKS=1 corepack pnpm exec playwright test tests/e2e/cinema-p6-real.spec.ts --reporter=line` — 1 pass (1.1m).
- Full suite, cùng ba cờ: lượt 1 `corepack pnpm test:e2e` — 207/215 pass; lượt 2 sau push — 208/215 pass. Cả hai lượt đều pass đủ 5 test mới của C-0683. Suite vẫn có test cũ chập chờn: C-0578, crowd-variants, C-0676, P6-real/C-0617/mode-switch; lượt 1 thêm C-0386 và C-0279, lượt 2 thêm timeout C-0224. P6-real chạy riêng pass; trong full suite lỗi ở khởi tạo phiên với trạng thái `DISCONNECTED`. Không sửa các test ngoài phạm vi.

### Ảnh nghiệm thu
Toàn bộ ảnh ngoài repo tại `E:\temp\c-0683\`: `before-1920x1080.png`; `tab-MC/Video/Không-khí/Khán-giả/Hệ-thống-1920x1080.png`; `tab-MC/Video-1600x900.png`; `case-b`, `case-d`, `case-f`, `case-g` 1920×1080; crop tab và điều khiển Play bản 2×.
