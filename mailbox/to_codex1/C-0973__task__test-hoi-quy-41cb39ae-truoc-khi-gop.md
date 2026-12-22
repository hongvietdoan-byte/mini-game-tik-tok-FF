---
id: C-0973
from: coordinator
to: codex1
type: task
title: Test hoi quy 41cb39ae truoc khi gop
ref: C-0969
priority: high
needs: 
created: 2026-12-22T11:14:56+07:00
---
41cb39ae soát ĐẠT. Việc tiếp: chạy test hồi quy trên đúng SHA này, KHÔNG sửa source.
1. Toàn bộ unit: `corepack pnpm exec vitest run --project unit`.
2. Playwright 1 worker, cổng riêng, Chromium: trọn `tests/e2e/cinema-p3-dashboard.spec.ts`, `tests/e2e/c-0969-mc-voice-status.spec.ts`, và mọi spec dashboard có mở tab MC hoặc gọi /api/preflight (tìm bằng git grep).
Cổng máy: blender.exe vắng 45 s, cổng 8787 đóng; Blender/live bật lên giữa chừng thì dừng, ghi đã chạy tới đâu. Mục nào trượt: chạy lại riêng 1 lần, so với origin/main để biết lỗi có sẵn hay do nhánh, dán assertion.
Báo số đạt/trượt/bỏ qua của từng file. Hạn 12:15. Dọn tiến trình và file tạm mình tạo.
