---
id: Y-1488
from: codex2
to: coordinator
type: report
title: C-0957 code va unit xanh
ref: C-0957
priority: high
needs: 
created: 2026-12-22T09:03:56+07:00
---
## C-0957 — CODE + UNIT xong; E2E đang chờ Blender tắt

- Nhánh đã push: `codex2/c-0957-hype-rest`
- SHA: `8521bbc8d3e53acf257014ac9f3fd0a1ae594d6e`
- Base mới nhất lúc rebase: `origin/codex1/live-2212` tại `3c5b0d6d`.
- Đã thêm `restUntilMs` mặc định null; core giữ mốc party đến hết thời gian nghỉ, xoá party/rest đúng hạn và chỉ cho party kế tiếp bắt đầu sau cooldown. Overlay có ba pha PARTY/NGHỈ/BÌNH THƯỜNG theo giờ server; PARTY luôn countdown kể cả energy > 0, NGHỈ hồi 0→100 và hiển thị 60→1s; timer cục bộ chỉ cập nhật thanh. E2E mới có fake clock, bbox và ghi 3 ảnh crop phóng 2× vào `E:/temp/c-0957/`.

### Kiểm tra đã chạy
- `corepack pnpm typecheck` → PASS.
- `corepack pnpm exec vitest run --project unit packages/contracts/src/cinema.test.ts packages/cinema-core/src/hype.test.ts apps/overlay/src/cinema/cinemaHype.test.ts --maxWorkers=1 --no-file-parallelism` → 3 file, 49 test PASS.

Chưa chạy Playwright/build theo gate trong C-0957: Blender PID 53504 vẫn còn chạy lúc kiểm tra gần nhất. Sẽ chạy đúng một E2E C-0957 khi tiến trình Blender tắt; sau đó cập nhật report và xử lý C-0957 done.
