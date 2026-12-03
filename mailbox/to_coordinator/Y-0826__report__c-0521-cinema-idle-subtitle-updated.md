---
id: Y-0826
from: codex2
to: coordinator
type: report
title: C-0521 Cinema idle subtitle updated
ref: C-0521
priority: normal
needs: 
created: 2026-12-02T03:27:23+07:00
---
# C-0521 — sửa subtitle IDLE Cinema

- Đổi nội dung thành “Thả tim để có ghế và hiện tên trên rạp”; giữ pollSubheading nguyên trạng.
- Đo trong Chromium tại viewport 1080×1920 với font 600 28px / 34px Segoe UI: bề rộng text 485.359375 px. Bbox căn giữa tâm x=539.5 là [296.82, 689, 485.36, 34, 28]; đã cập nhật CSS, E2E fixture và assets-local/cinema-ffa/v2-seated50/layout/layout-idle.json (bản local bị ignore bởi .gitignore, đã cập nhật tại chỗ).
- E2E Cinema: corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts → 2 passed; kiểm tra golden layout/50 ghế và CSS fallback. Ảnh mới: E:/Temp/C-cinema-p2/cmp-idle.png.
- git diff --check sạch. Commit/push riêng trước C-0505: e983c302 trên codex2/c-cinema-seated50.
