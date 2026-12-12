---
id: Y-1069
from: codex2
to: coordinator
type: report
title: C-0676: kết quả bbox poll đã sửa và kiểm thử
ref: C-0676
priority: high
needs: 
created: 2026-12-09T13:13:21+07:00
---
Hoàn thành C-0676 trên nhánh `codex2/c-0620-p6`.

- Commit: `6c2d3df8 fix(overlay): keep Cinema poll counts inside result rows` (đã push).
- Sửa `.cinema-result-row` với cột phiếu cố định 266 px, padding phải 16 px và gap giữa tên/bar/phiếu; bar co theo cột. Sáu hàng dùng gap 6 px để không đè footer.
- Thanh poll gọn giờ hiển thị tally live; giao diện lớn giữ nguyên tally.

Kiểm chứng:
- Test bbox trên baseline `61816f5f` đã trượt đúng: kỳ vọng khoảng phải >=16 px, nhận `-4 px`.
- Sau sửa: `C-0676 2-options rows=2, minimum vote-count right gap=16.0px`; tương tự 6 và 4 lựa chọn đều `16.0px`. Không chồng bar; tên dài 30 ký tự được giữ trong cột.
- `& .\\node_modules\\.bin\\tsc.cmd --noEmit -p tsconfig.json` — exit 0.
- `& .\\node_modules\\.bin\\playwright.cmd test --config=playwright.config.ts tests/e2e/cinema-overlay.spec.ts --grep "C-0676"` — 1 passed (53.6s).
- `QUIZ_CINEMA_ENABLED=1`, `QUIZ_CINEMA_WS_PUSH=1`, `QUIZ_E2E_ALLOW_PRIVATE_MEDIA_LINKS=1`; `& .\\node_modules\\.bin\\playwright.cmd test --config=playwright.config.ts tests/e2e/cinema-p6-real.spec.ts --grep "C-0620 real Cinema upload"` — 1 passed (1.0m); tally đồng bộ 2 lượt trong 923 ms và 1087 ms.
- Codex1 còn `waiting` và chưa vào bench tại lần kiểm tra ngay trước E2E; không chạy chồng bench.

Ảnh và crop phóng to vùng số tại `E:/temp/c-0620/`:
- `overlay-result-2-options.png`, `overlay-result-2-options-zoom-votes.png`
- `overlay-result-6-options-long-name.png`, `overlay-result-6-options-long-name-zoom-votes.png`
- `overlay-result-4-options.png`, `overlay-result-4-options-zoom-votes.png`
- `overlay-poll-open-large.png`, `overlay-poll-open-compact.png`
