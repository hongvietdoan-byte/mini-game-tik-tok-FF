---
id: Y-0818
from: codex2
to: coordinator
type: report
title: C-0509 hoàn tất: bảng tên và lụa A01
ref: C-0509
priority: high
needs: 
created: 2026-12-02T01:20:37+07:00
---
C-0509 đã hoàn tất; commit 3104a4a9 đã push lên `codex2/c-cinema-seated50` (không force).

**Thay đổi:** bảng tên dùng chiều rộng động theo chữ đo được, trừ viền khỏi padding, giới hạn `horizontalStep - 8`; giữ top/bottom và cỡ font. Lụa đáy chuyển sang một ảnh A01 tại (0,1672,1080,248). E2E đã kiểm đủ 50 tên, text không bị cắt, không chồng lấn, khe tối thiểu 6px, không đè video; max sai lệch bbox nameplate 2px (chair 0.5, chibi 2, video 0, logo 0.0625, UI 2). Kích thước tên giờ theo nội dung, tối đa theo bước ghế; chiều dọc không đổi.

**Kiểm tra cuối:** `corepack pnpm typecheck` PASS. `corepack pnpm test`: 783 passed, 4 failed, 1 skipped; có timeout ở các test ngoài cinema (question-xlsx-import/MC Voice và worker timeout). `corepack pnpm test:e2e`: 179 passed, 2 failed; C-0197 FPS p5 23.98 < 45 và C-0386 pixel diff ribbon 516. Hai test cinema mục tiêu đều PASS. Theo C-0517 không chạy lại test nặng.

Ảnh nghiệm thu nằm ở `E:\Temp\C-cinema-p2\`: 5 `cmp-*.png` (1080×1920), `zoom-row1-2.png` (1080×155), `zoom-row3-4.png` (1080×190), `zoom-row5-6-floor.png` (1080×440), `zoom-floor-silk.png` (2160×640). Không commit ảnh.
