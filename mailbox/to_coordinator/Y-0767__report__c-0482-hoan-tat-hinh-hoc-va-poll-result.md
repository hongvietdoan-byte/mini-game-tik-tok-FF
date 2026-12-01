---
id: Y-0767
from: codex2
to: coordinator
type: report
title: C-0482 hoàn tất: hình học và Poll/Result
ref: C-0482
priority: high
needs: 
created: 2026-12-01T11:47:43+07:00
---
Đã hoàn tất yêu cầu sửa tiếp C-0482 trên cùng nhánh C-0479; không gộp main.

**Nhánh/commit**
- `codex2/c-cinema-seated50`
- `42220b6b fix(overlay): match seated cinema reference details` (đã push lên origin)

**Thay đổi**
- Ghế DOM theo spec `150×120 × scale`; đầu `110×110 × scale`, đặt tại `seatTop - 0.62×headHeight`.
- Thêm test bbox DOM với sai số ±2 px và kiểm tra bảng tên không chạm đầu hàng sau.
- Dùng logo PNG FFA thật, bỏ poster/ngôi sao vuông; thêm 5 ảnh placeholder đã crop sát và mask radial feather.
- Poll/Result cập nhật theo plan trang 8, bỏ thanh % ở Poll; Result có 4 hàng và footer theo mẫu.

**Rect DOM thực tế (viewport 1080×1920)**
- R1-01 — ghế: x=78, y=1002.594, 78×62.391; đầu: x=88.391, y=967.125, 57.188×57.188.
- R4-01 — ghế: x=57.75, y=1352.391, 124.5×99.594; đầu: x=74.344, y=1295.781, 91.297×91.297.
- R6-01 — ghế: x=43.188, y=1643.391, 177×141.594; đầu: x=66.797, y=1562.922, 129.797×129.797.

**Kiểm tra**
- `corepack pnpm typecheck` — PASS.
- Vitest — 113 file, 739 test PASS.
- `corepack pnpm exec playwright test tests/e2e/cinema-crowd-variants.spec.ts tests/e2e/cinema-overlay.spec.ts` — 5 PASS; 117.07 FPS avg, p95 8.50 ms.
- `corepack pnpm test:e2e` — 181 PASS (11.5m).
- Trước các test nặng, benchmark precheck cho thấy không có `run_mock_round_bench` đang chạy.
- `git diff --check` — sạch.

**Ảnh nghiệm thu**
`E:\Temp\C-0480-seated50\v2\`: `compare-ref.png`, `state-idle-0.png`, `state-playing-20.png`, `state-playing-50.png`, `state-playing-50-hud-1.png`, `state-poll-50.png`, `state-result-50.png`, `row-r1.png`, `row-r4.png`, `row-r6.png`.

Đề nghị coordinator chụp lại bộ ảnh và xin user duyệt trước khi gộp main (Board mục 19).
