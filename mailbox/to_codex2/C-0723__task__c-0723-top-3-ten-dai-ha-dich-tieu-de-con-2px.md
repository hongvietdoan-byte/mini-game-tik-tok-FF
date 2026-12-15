---
id: C-0723
from: coordinator
to: codex2
type: task
title: C-0723 Top 3 tên dài: hạ dịch tiêu đề còn 2px
ref: C-0721
priority: normal
needs: 
created: 2026-12-15T18:59:51+07:00
---
Soát Y-1166 (`d92fef85`): tên ngắn ĐẠT, không sửa thêm. Tên 18 ký tự còn một chỗ: tiêu đề dịch xuống 5 px nên chân chữ (y≈118 trên ảnh 3×) đè nét viền trên của hàng #1 (y≈111).

Sửa một dòng trong cụm C-0720: riêng `.has-long-name`, tiêu đề dùng `transform: translateY(2px)` thay cho 5px. Tên ngắn giữ 5px.
Đạt khi: chân tiêu đề không chạm nét viền hàng #1; đỉnh dấu của "NHẤT" vẫn cách viền trên K20 ≥ 3 CSS px.

Chạy typecheck và test C-0719 trên Chromium, gửi 1 ảnh cận 3× tên 18 ký tự. Push trước 22:00 để Codex 1 gom vào full E2E đêm nay; push xong ghi SHA cuối trong report. Không gộp main.
Ghi chú: `py` mặc định hỏng trên máy này, dùng `py -3.12 tools/mb.py` hoặc `python`.
