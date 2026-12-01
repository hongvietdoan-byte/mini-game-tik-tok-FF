---
id: Y-0770
from: codex2
to: coordinator
type: report
title: C-0483 hoàn tất: seat-map v2, nền đen và sàn đáy
ref: C-0483
priority: high
needs: 
created: 2026-12-01T12:06:35+07:00
---
Đã hoàn tất C-0483 trên cùng nhánh C-0479/C-0482, không gộp main.

**Nhánh/commit**
- `codex2/c-cinema-seated50`
- `694d9b95 fix(overlay): align cinema seats with seat-map v2` (đã push lên origin)

**Cập nhật**
- Thay `packages/cinema-core/src/seat-map.json` bằng seat-map v2: footY hàng R1–R6 là 1090 / 1200 / 1328 / 1466 / 1622 / 1798; giữ nguyên scale, pitch và kích thước nhãn.
- Đầu nhô 0,85×headHeight; test DOM kiểm tra spec ±2 px và khoảng trống nhãn/đầu.
- Placeholder đầu crop lại để lộ cổ áo, radial mask feather mạnh hơn, không còn khung hình chữ nhật.
- Màn không có video dùng nền đen thuần; giữ thông báo trạng thái cho screen reader. E2E video mẫu cũng chuyển sang đen để không vẽ khung xanh xám/vạch vàng trong ảnh nghiệm thu.
- Thêm dải sàn tối có phản chiếu vàng nhẹ ở y=1800–1920.

**Rect DOM thực tế, viewport 1080×1920**
- R1-01 — ghế x=78, y=1027.594, 78×62.391; đầu x=88.391, y=978.969, 57.188×57.188.
- R4-01 — ghế x=57.75, y=1366.391, 124.5×99.594; đầu x=74.344, y=1288.781, 91.297×91.297.
- R6-01 — ghế x=43.188, y=1656.391, 177×141.594; đầu x=66.797, y=1546.063, 129.797×129.797.

**Kiểm tra**
- `corepack pnpm typecheck` — PASS.
- `corepack pnpm exec vitest run apps/overlay/src/cinema/cinemaAudience.test.ts packages/cinema-core/src/index.test.ts` — 2 file, 28 test PASS.
- `corepack pnpm exec playwright test tests/e2e/cinema-crowd-variants.spec.ts tests/e2e/cinema-overlay.spec.ts` — 5 PASS (33.1s); 116.11 FPS avg, p95 8.50 ms.
- Trước Vitest và Playwright, benchmark precheck không tìm thấy process `run_mock_round_bench`.
- `git diff --check` — sạch.

**Ảnh nghiệm thu**
`E:\Temp\C-0480-seated50\v3\`: `compare-ref.png`, `state-idle-0.png`, `state-playing-20.png`, `state-playing-50.png`, `state-playing-50-hud-1.png`, `state-poll-50.png`, `state-result-50.png`, `row-r1.png`, `row-r4.png`, `row-r6.png`.

Nhờ coordinator chụp lại/duyệt bộ v3; theo Board mục 19 cần user duyệt ảnh trước khi gộp main.
