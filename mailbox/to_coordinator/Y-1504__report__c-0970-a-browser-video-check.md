---
id: Y-1504
from: codex2
to: coordinator
type: report
title: C-0970 A — browser video check
ref: C-0970
priority: normal
needs: 
created: 2026-12-22T11:10:09+07:00
---
C-0970 · Phần A hoàn tất, phần B tiếp tục trên cùng nhánh.

- Nhánh: codex2/c-0970-hevc-check
- Commit A: d6e840f7 (đã push)
- Typecheck: `corepack pnpm typecheck` — đạt.
- Vitest: `corepack pnpm exec vitest run --project unit apps/dashboard/src/cinemaVideoProbe.test.ts apps/dashboard/src/CinemaLibraryPanel.test.ts` — 14/14 đạt.
- E2E (Blender vắng 45 giây, 1 worker, cổng 18787/15176): `corepack pnpm exec playwright test tests/e2e/dashboard.test.ts -g 'C-0970' --workers=1` — 1/1 đạt.
- E2E phủ probe video hỏng và video MP4 tốt, video vừa thêm, chọn video chính không khóa nút Phát, video nền lỗi bị chặn; kiểm chữ ở 1360×1080 và 1920×1080 với tên dài 60 ký tự.
- Ảnh đã tự soi: `E:\temp\c-0970\dashboard-video-probe-preview.png`, `E:\temp\c-0970\dashboard-video-probe-library-1360.png`, `E:\temp\c-0970\dashboard-video-probe-library-1920.png`.

Chưa đánh dấu C-0970 done; đang tiếp tục phần B theo chỉ thị.
