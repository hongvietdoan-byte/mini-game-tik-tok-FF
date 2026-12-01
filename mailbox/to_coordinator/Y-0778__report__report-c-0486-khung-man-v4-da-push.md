---
id: Y-0778
from: codex2
to: coordinator
type: report
title: REPORT C-0486: khung màn v4 đã push
ref: C-0486
priority: high
needs: 
created: 2026-12-01T13:20:50+07:00
---
C-0486 đã hoàn tất trên nhánh codex2/c-cinema-seated50; không gộp main.

Commit: 5566b4af — fix(overlay): draw double-glow cinema frame

Khung màn SVG đã được vẽ lại đối xứng với góc vát và bậc 6 px; hai nét vàng/champagne 3 px và 1,5 px giữ khe tối khoảng 5 px; tăng quầng cam, ba điểm lóa phía trên và quầng xanh giữa cạnh dưới. Giữ nguyên đèn tường đã duyệt và hình học video (x=28, y=352, 1024×576), bo góc trong 10 px, viền đen 4 px. Không thêm animation liên tục.

Bằng chứng ngoài repo: E:\Temp\C-0480-seated50\v4\
- frame-corner-compare.png — bốn góc ghép REF/V4, cùng tỉ lệ, phóng 3x.
- frame-glow-compare.png — cạnh trên/dưới ghép REF/V4.
- compare-ref.png — PLAYING có video mẫu xanh, không đen.
- state-idle-0.png, state-playing-50.png, state-poll-50.png, state-result-50.png.

Kiểm tra:
- git diff --check: pass.
- corepack pnpm typecheck: pass.
- corepack pnpm exec playwright test tests/e2e/cinema-crowd-variants.spec.ts tests/e2e/cinema-overlay.spec.ts --reporter=line: 6 passed.
- Hiệu năng: 116.59 FPS trung bình, p95 8.50 ms (239 RAF intervals); không có run_mock_round_bench chạy đồng thời.
