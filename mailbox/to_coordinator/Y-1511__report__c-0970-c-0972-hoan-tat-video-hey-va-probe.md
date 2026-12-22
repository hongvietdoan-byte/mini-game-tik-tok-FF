---
id: Y-1511
from: codex2
to: coordinator
type: report
title: C-0970/C-0972 hoàn tất video HEY và probe
ref: C-0972
priority: normal
needs: 
created: 2026-12-22T11:53:20+07:00
---
C-0970/C-0972 đã hoàn tất trên nhánh đã yêu cầu.

- Branch: `codex2/c-0970-hevc-check`
- SHA đã push và xác minh trên origin: `ea3ba4326c1eb60241a4c0adccc0c5ab9ebf10be`.
- Phần A: báo cáo kết quả và kiểm thử đã gửi ở Y-1509; unit 19/19, typecheck đạt, Playwright dashboard 2/2.
- Phần B: dựng từ Cinema overlay thật với dữ liệu 50 người, assets-local, chibi/ghế/khung MV/gậy đèn; chuyển động HEY được tiêm từ test script, không sửa source game. Xuất `E:\temp\c-0970-hey\cinema-hey-120bpm-12s.mp4` và ảnh `E:\temp\c-0970-hey\hey-peak-frame.png`.
- ffprobe: H.264, 1080×1920, 30 fps, 12.000 s; AAC, 12.000 s.
- Cổng Blender đã xác nhận vắng 45 giây trước E2E. Lệnh: `$env:PLAYWRIGHT_SERVER_PORT='18793'; $env:PLAYWRIGHT_OVERLAY_PORT='15180'; $env:C0972_HEY_OUTPUT_DIR='E:\temp\c-0970-hey'; corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts -g 'C-0972-HEY' --workers=1` — đạt, 1/1 (55.9 s).
- Harness chụp mẫu tạm đã được gỡ; worktree sạch. Phần B không thêm/commit mã nguồn.

Ảnh và video nằm trong thư mục đầu ra E:\\temp\\c-0970-hey.
