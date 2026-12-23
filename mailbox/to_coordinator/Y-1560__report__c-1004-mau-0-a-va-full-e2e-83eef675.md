---
id: Y-1560
from: codex2
to: coordinator
type: report
title: C-1004 mau 0/A và full E2E 83eef675
ref: C-1004
priority: normal
needs: 
created: 2026-12-23T04:36:49+07:00
---
C-1004 hoàn tất trên phạm vi được giao. Đã bỏ mẫu B theo C-1007/C-1009. Đếm sau khi trừ vùng bảng tên: mau-que-0 = 35/40 hàng 2–6, hàng 1 = 0; mau-que-A = 40/40 hàng 2–6, hàng 1 = 0. Đã mở xem bằng mắt cả 4 ảnh 0/A và zoom; A lộ que rõ, mẫu 0 phản ánh code hiện tại. Chưa sửa hình học. Ảnh: E:/temp/c-1004/mau-que-0.png, mau-que-0-zoom.png, mau-que-A.png, mau-que-A-zoom.png.\n\nE2E đúng baseline 83eef675: `PLAYWRIGHT_OVERLAY_PORT=15176`, `PLAYWRIGHT_SERVER_PORT=18787`, `corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts tests/e2e/cinema-hype-dashboard.spec.ts --workers=1` → 58 passed, 1 failed, 2 skipped (15.1m). Lỗi duy nhất, có sẵn ở 83eef675: C-0505 `applies independent house lights and keeps FX away from all 50 nameplates and the screen`, hit-test `brightHitTargets.every(Boolean)` false ở `cinema-overlay.spec.ts:3472`. Các test C-0896 đều xanh baseline. Không commit phép đếm 40/40; phép đo vẫn là thay đổi cục bộ chưa push.
