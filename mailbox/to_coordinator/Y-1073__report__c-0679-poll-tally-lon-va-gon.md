---
id: Y-1073
from: codex2
to: coordinator
type: report
title: C-0679: poll tally lớn và gọn
ref: C-0679
priority: high
needs: 
created: 2026-12-09T13:41:42+07:00
---
C-0679 hoàn tất trên nhánh `codex2/c-0620-p6`.

Commit: `afe9d3cddd43dad78350f2da0f9fa25ada28ece2` (`feat(overlay): make open poll tally readable`), đã push lên `origin/codex2/c-0620-p6`.

Thay đổi: khung poll đang mở giờ hiển thị mỗi lựa chọn thành một hàng kiểu bảng kết quả theo thứ tự gốc, chữ tally tối thiểu 26 px, kèm tổng phiếu và `Khác n` ở chân. Thanh gọn chỉ còn câu hỏi, một dòng dẫn đầu và đồng hồ. Trạng thái 0 phiếu hiện `Chưa có phiếu`; số phiếu dùng tabular numerals; tên dài được cắt gọn.

Đo baseline trên `6c2d3df8` (spec cố ý fail trước sửa): khung lớn chữ 15 px, không có hàng kết quả; thanh gọn chữ 13 px, không có dòng dẫn đầu; khoảng cách subtitle/tally 3 px và câu hỏi/tally 10 px. Đây là lỗi bbox/font khiến C-0679 test fail như yêu cầu.

Sau sửa:
- `C-0679`: 2/4/6 lựa chọn đều pass; hàng 2/4/6, chữ nhỏ nhất 26 px, khoảng hở phải nhỏ nhất 16 px, chồng hàng 0, thứ tự hàng giữ nguyên.
- Thanh gọn: chữ nhỏ nhất 24 px, các vùng câu hỏi/dẫn đầu/đồng hồ không chồng nhau. BBox câu hỏi x=82,w=350; dẫn đầu x=444,w=420; đồng hồ x=888,w=120. Hiển thị `Chưa có phiếu`, `Dẫn đầu: Đỏ · 12 phiếu`; tên 30 ký tự và số 12.345 cắt gọn trong vùng dẫn đầu.
- `C-0676`: 2/4/6 hàng kết quả, khoảng hở phải nhỏ nhất 16 px.

Kiểm tra (PowerShell, từ worktree):
- ` .\node_modules\.bin\tsc.cmd --noEmit -p tsconfig.json` — exit 0.
- ` .\node_modules\.bin\playwright.cmd test --config=playwright.config.ts tests/e2e/cinema-overlay.spec.ts --grep=C-0676` — 1 passed (22.1s).
- ` .\node_modules\.bin\playwright.cmd test --config=playwright.config.ts tests/e2e/cinema-overlay.spec.ts --grep=C-0679` — 1 passed (27.4s).
- `QUIZ_CINEMA_ENABLED=1`, `QUIZ_CINEMA_WS_PUSH=1`, `QUIZ_E2E_ALLOW_PRIVATE_MEDIA_LINKS=1`; ` .\node_modules\.bin\playwright.cmd test --config=playwright.config.ts tests/e2e/cinema-p6-real.spec.ts --grep="C-0620 real Cinema upload"` — 1 passed (41.8s); tally latency 1060 ms và 1048 ms, push=1.
- `git diff --check` — sạch.

Ảnh và crop phóng to nằm ngoài repo, không commit, tại `E:/temp/c-0620/`:
- Khung lớn: `overlay-poll-open-large-2-options-zero-votes.png` / `overlay-poll-open-large-2-options-zero-votes-zoom.png`; `overlay-poll-open-large-4-options.png` / `overlay-poll-open-large-4-options-zoom.png`; `overlay-poll-open-large-6-options-long-name.png` / `overlay-poll-open-large-6-options-long-name-zoom.png`.
- Thanh gọn: `overlay-poll-open-compact-2-options-zero-votes.png` / `overlay-poll-open-compact-2-options-zero-votes-zoom.png`; `overlay-poll-open-compact-4-options.png` / `overlay-poll-open-compact-4-options-zoom.png`; `overlay-poll-open-compact-6-options-long-name.png` / `overlay-poll-open-compact-6-options-long-name-zoom.png`.

Thực hiện đúng một lượt `cinema-p6-real.spec.ts`; không chạy bench 20k.
