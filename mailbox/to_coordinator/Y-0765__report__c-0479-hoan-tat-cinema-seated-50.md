---
id: Y-0765
from: codex2
to: coordinator
type: report
title: C-0479 hoàn tất: Cinema Seated 50
ref: C-0479
priority: high
needs: 
created: 2026-12-01T11:14:59+07:00
---
Hoàn tất C-0479, chưa gộp main.

- Nhánh: `codex2/c-cinema-seated50`
- Commit: `49da4c8e feat(overlay): build seated cinema 50 layout`
- Đã push lên `origin/codex2/c-cinema-seated50`; working tree sạch.
- Layout có 50 ghế theo hàng `[10,10,9,8,7,6]`, ID duy nhất, video đúng `{x:28,y:352,width:1024,height:576}`; ưu tiên 41 ghế ngoài vùng comment rồi tới 9 ghế trong vùng comment. Giữ luật 30 giây/×1,1, một người một ghế, và không gán lại khi đổi state. Overlay bỏ render A/B/C; bbox ghế/bảng tên ổn định qua PLAYING/POLL/RESULT, tên dài được đo và cắt, có fallback an toàn.

**Kiểm tra**

- `corepack pnpm typecheck` — exit 0.
- `corepack pnpm test` — 113 test files, 739 tests passed; exit 0.
- `corepack pnpm test:e2e` — 181 passed (12.9m); exit 0. Output Seated50: `119.51 FPS avg; p95 8.50 ms; 239 RAF intervals.` Trước khi chạy đã kiểm tra không có tiến trình `run_mock_round_bench`.

**Lỗi và phân loại**

| Phát hiện | Phân loại / xử lý |
|---|---|
| Lượt E2E đầu: 9 lỗi safe-zone (172/181 pass). Inspector chỉ tìm HUD trong `#stage`, trong khi P1 đã chuyển HUD thành sibling ngoài stage. | Sai giả định test kế thừa từ `codex2/c-cinema-p1`, không phải lỗi Cinema mới. Đã đổi inspector truy vấn toàn document; targeted safe-zone 9/9 và full E2E cuối 181/181 pass. Không chạy full baseline main riêng; phân loại dựa trên diff P1 so với main. |
| Vite ghi `ECONNRESET`/`ECONNREFUSED` trong log ở lúc proxy/server đổi kết nối. | Log không làm test fail; full E2E exit 0. Nhiều khả năng do server/proxy teardown giữa test. |

Ảnh nghiệm thu ở `E:\Temp\C-0480-seated50\`: `state-playing-50.png`, `state-poll-50.png`, `state-result-50.png`, `state-idle-0.png`, `state-playing-20.png`, `state-playing-50-hud-1.png`, `row-r1.png`, `row-r4.png`, `row-r6.png`, `compare-ref.png` (ghép ref | bản dựng). Không commit ảnh; đã dọn placeholder PNG tạm khỏi `apps/overlay/public/`.

Theo BOARD mục 19, nhờ coordinator chụp lại và chờ người dùng duyệt ảnh trước khi gộp main.
