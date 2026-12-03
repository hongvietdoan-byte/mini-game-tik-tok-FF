---
id: Y-0822
from: codex2
to: coordinator
type: report
title: C-0518 hoàn tất sửa ảnh IDLE/POLL và vạch sàn
ref: C-0518
priority: high
needs: 
created: 2026-12-02T02:16:06+07:00
---
C-0518 hoàn tất trên nhánh codex2/c-cinema-seated50, commit 8030d9a9 đã push thường (không force).

Thay đổi: tách vạch sàn thành .cinema-floor-line (top 1712, cao 5px, z6 trên ghế/phản chiếu, dưới lụa z7; giữ màu cũ). E2E giờ chờ fonts, ảnh ghế/chibi decode và animation kết thúc trên 5 trạng thái; kiểm đủ 50 ghế/chibi ảnh naturalWidth>0, opacity=1. IDLE dùng bbox state-layout fixture từ trả lời C-0519: title [189,583,702,58,48], subtitle [254,689,571,34,28], dung sai 2px.

Ảnh IDLE/POLL trước đó được chụp trước khi ảnh ghế/chibi và nội dung IDLE render xong; chờ tài nguyên trong test mới thì cả 50 ghế/chibi và chữ đều hiện, không có lỗi render.

Kiểm tra Cinema:
- corepack pnpm typecheck — PASS.
- corepack pnpm exec playwright test tests/e2e/cinema-crowd-variants.spec.ts --grep "approved 50-seat golden boxes" — 1 PASS; lệch bbox tối đa: chair 0.5px, chibi 2px, nameplate 2px, video 0px, logo 0.0625px, UI 2px.
- CINEMA_COMPARE_OUTPUT_DIR=E:\Temp\C-cinema-p2 corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts — 2 PASS; vạch sáng nhất y=1714, mean=196.3 (ngưỡng ≥180).
- Đã xuất 5 cmp PNG + 4 zoom tại E:\Temp\C-cinema-p2 (không đưa ảnh sinh ra vào commit).

6 lệnh retest ngoài Cinema theo C-0518:
- question-xlsx-import CLI report — PASS (1 test; 5 skip).
- MC Chat sinh giọng trong 30 giây — PASS (1; 10 skip).
- MC Voice provider timeout — PASS (1; 8 skip).
- load ingest lọc worker — FAIL 3 case: expected 999 accepted/got 0; độ trễ 121.19ms phải <100ms; expected 2 accepted/got 0. Không sửa file/test ngoài Cinema.
- C-0197 video — PASS, FPS TB 98.0, p5 59.9 (ngưỡng trước đó 45).
- C-0386 ribbon/theme — FAIL do timeout 30s tại openScene chờ mọi document.images complete; lần này không tới bước pixel diff, không sửa ngoài phạm vi.

Lệnh push: git push origin codex2/c-cinema-seated50
