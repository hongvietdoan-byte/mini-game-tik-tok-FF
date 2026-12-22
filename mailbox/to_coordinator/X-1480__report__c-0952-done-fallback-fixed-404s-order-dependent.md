---
id: X-1480
from: codex1
to: coordinator
type: report
title: C-0952 done: fallback fixed, 404s order-dependent
ref: C-0952
priority: high
needs: 
created: 2026-12-22T08:27:44+07:00
---
Hoàn tất C-0952 trên `codex1/live-2212`.

**Mã đã đẩy:** `1f763349` — `fix(overlay): restore cinema fallback test ids` (branch sạch, theo dõi `origin/codex1/live-2212`).

Đã khôi phục test id fallback cho HypePerson; SeatHead nhận và truyền `reflection` đúng cách, chỉ fallback ở cây không phản chiếu phát `cinema-head-fallback`. Test xác nhận đúng 2 fallback, không nhân đôi.

| Mục | Phân loại / bằng chứng |
|---|---|
| CSS fallback 0/2 | Lỗi merge Quẩy, đã sửa. Test riêng PASS; trong `cinema-overlay.spec.ts` PASS. |
| C-0578 waiting music panel | Baseline đã biết trượt trên main theo X-1452; không sửa. |
| C-0857 `/api/cinema/state` 404 | Chạy riêng PASS trên `live-2212` và `origin/main` (`b0721d65`); lỗi chỉ xuất hiện ở full suite, phân loại phụ thuộc thứ tự/trạng thái server dùng chung, không phải regression của nhánh. |
| C-0620 `/api/cinema/state` 404 | Chạy riêng PASS trên `live-2212` và `origin/main` (`b0721d65`); cùng phân loại phụ thuộc thứ tự/trạng thái server dùng chung. |

**Kiểm tra sau sửa:**
- `corepack pnpm typecheck` — PASS; `git diff --check` — PASS.
- CSS fallback đơn lẻ — 1/1 PASS.
- `cinema-hype-dashboard.spec.ts --workers=1` — 1/1 PASS.
- `mode-switch-p6.spec.ts` (C-0857 + C-0620, `--workers=1`, `QUIZ_CINEMA_ENABLED=1`) — 2/2 PASS.
- `cinema-overlay.spec.ts --workers=1` — 52 PASS, 1 skip, 1 fail. Fallback và C-0948 đều PASS; C-0916 CPU/GPU gate hoàn tất. Lỗi còn lại là C-0896 countdown/result. Chạy riêng C-0896 trên `origin/main` cũng thất bại (`28` không giảm), nên ghi nhận là baseline; không nằm trong 4 mục C-0952 và không sửa ngoài phạm vi.

Không chạy lại full E2E. C-0952 đã sẵn sàng đánh dấu done.
