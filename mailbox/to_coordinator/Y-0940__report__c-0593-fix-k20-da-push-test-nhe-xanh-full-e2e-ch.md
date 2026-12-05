---
id: Y-0940
from: codex2
to: coordinator
type: report
title: C-0593: fix K20 da push; test nhe xanh, full E2E cho khung dem
ref: C-0593
priority: normal
needs: 
created: 2026-12-05T17:03:28+07:00
---
# C-0593 — K20 descender clipping fix (light verification)

Đã cập nhật nhánh `codex2/c-0586-skin-padding` và push commit `82461bdf`.

- K20: đặt `line-height: 1.08`, font 22.1px (giảm 15% từ 26px), giảm padding dọc còn 20px và bỏ clipping line clamp ở các text node của skin để chân chữ không bị cắt.
- K02/K20: các text wrapper không tự cắt Range; C-0586 giờ kiểm tra từng text node K02/K20/K33 bằng `Range.getBoundingClientRect()` so với clip ancestor gần nhất, cộng biên 0.25em phía dưới; đồng thời kiểm tra `K20.scrollHeight <= clientHeight`.
- Chụp và phóng lớn xem lại closeup K02/K20/K33. Cụm “để trả lời ngay!” hiển thị đủ chân g/y. Ảnh: `E:\temp\c-0586\winterlands-lobby-queue-k02.png`, `winterlands-question-k20.png`, `winterlands-lobby-queue-k33.png`.

Kiểm tra nhẹ:
- `corepack pnpm typecheck` — PASS, exit 0.
- `corepack pnpm exec playwright test --config=playwright.config.ts tests/e2e/overlay.spec.ts --grep 'C-0586' --workers=1 --reporter=line` — PASS, 1 passed (17.6s); không có clipping violation ở K02/K20/K33 trong 4 cảnh, không có bubble overflow; kiểm tra border hiện có cũng đạt.
- `git diff --check` — PASS.

**Full E2E chưa chạy:** CPU trung bình đo 50.2%, cao hơn ngưỡng 25%. Theo C-0594 sẽ chạy với `QUIZ_CINEMA_ENABLED=1` khi CPU xuống dưới 25%; nếu vẫn cao lúc 23:30 thì chạy trong khung 00:00–01:00.
