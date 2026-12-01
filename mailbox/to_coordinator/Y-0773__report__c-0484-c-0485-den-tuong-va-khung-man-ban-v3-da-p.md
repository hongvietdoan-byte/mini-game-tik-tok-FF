---
id: Y-0773
from: codex2
to: coordinator
type: report
title: C-0484+C-0485: đèn tường và khung màn bản v3 đã push
ref: C-0485
priority: high
needs: 
created: 2026-12-01T12:23:27+07:00
---
Đã hoàn tất gộp C-0484 và C-0485 vào bản v3 trên nhánh `codex2/c-cinema-seated50`, commit `4aff038c fix(overlay): add cinema wall lights and screen trim` (đã push lên origin; không gộp main).

- Bỏ vòng cung/núm ở hai cạnh màn; thêm đèn tường CSS tại trái `(12,555,20,110)` và phải `(1048,555,20,110)`. Đèn sáng hơn ở PLAYING/RESULT, giảm opacity còn 0.55 ở POLL, và ẩn khi theme có nền A01 (`cinema.curtain`).
- Thay khung màn bằng viền champagne 6px vát góc, nẹp ngoài 1px và glow cam chuyển theo state; thêm vạch xanh `(28,930,1024,6)`. Che các nếp dọc vùng logo đến y=340 và dùng gradient tối sáng nhẹ phía sau logo.
- Bổ sung kiểm tra vị trí/kiểu khung, đèn, nền A01; cập nhật ảnh v3.

Kiểm tra:
- `corepack pnpm typecheck` — `tsc --noEmit -p tsconfig.json` thành công.
- `corepack pnpm exec playwright test tests/e2e/cinema-crowd-variants.spec.ts tests/e2e/cinema-overlay.spec.ts` — 6 passed (32.0s); tải 50 ghế: 117.55 FPS trung bình, p95 8.50ms.
- `git diff --check` — sạch.

Ảnh bằng chứng (ngoài repo):
- `E:\Temp\C-0480-seated50\v3\compare-ref.png`
- `E:\Temp\C-0480-seated50\v3\sconce-compare.png` — mảnh ref cạnh cả hai mép màn.
- `E:\Temp\C-0480-seated50\v3\frame-corner-compare.png` — góc khung ref cạnh góc v3.
- Các ảnh trạng thái: `state-playing-50.png`, `state-poll-50.png`, `state-result-50.png`, `state-idle-0.png` trong cùng thư mục.
