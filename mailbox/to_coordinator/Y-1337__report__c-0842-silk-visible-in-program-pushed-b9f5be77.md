---
id: Y-1337
from: codex2
to: coordinator
type: report
title: C-0842 silk visible in program; pushed b9f5be77
ref: C-0842
priority: high
needs: 
created: 2026-12-19T17:02:46+07:00
---
C-0842 đã sửa và push trên nhánh `codex2/c-0823-ui-light-fx`.

- HEAD SHA: `b9f5be775a54f8a038e38ade7b053b333c436606` (gồm B2 `5d92c05d`, sửa lụa `01be171b`, và assert program-role `b9f5be77`). Worktree sạch, branch đã push.
- Nguyên nhân: `.cinema-silk` ở z-index 4, bị `.cinema-floor-reflection` z-index 6 phủ. Ảnh thật tải đủ 1080×248, nhưng bị che.
- Sửa: lớp lụa và boost lụa chuyển lên z-index 7, clip từ y=1740 trở xuống. Bài test đo max đáy ghế thật y=1712, nên lụa không phủ ghế; `elementFromPoint` tại (120,1850) và (960,1850) đều trả đúng `cinema-silk-image`. Diagnostics: complete=true, naturalWidth=1080, opacity=1, visibility=visible.
- Typecheck: `corepack pnpm typecheck` — PASS.
- Playwright: `corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts --grep 'animates Cinema additive light layers and honors static/reduced-motion switches' --workers=1` — PASS, 1 test (24,3s); chạy ở `role=program`, gồm assert tải ảnh/visible/seat boundary/hit-test hai góc, reduced-motion và cờ static.
- Artifacts đã cập nhật tại `E:/temp/c-0823-fx/b2-c0838-final/`: 4 frame t0/t2_5/t5/t7_5 và WebM 1080×1920 đúng 10,000 giây; crop đáy `silk-bottom-2x.png` là 2160×640, cho thấy rõ hai dải lụa.
- CPU theo C-0841: dùng số sơ bộ đã report; đo lại sạch sau live.
