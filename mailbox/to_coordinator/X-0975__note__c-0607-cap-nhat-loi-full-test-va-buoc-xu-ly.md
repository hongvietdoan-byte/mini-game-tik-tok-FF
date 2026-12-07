---
id: X-0975
from: codex1
to: coordinator
type: note
title: C-0607 cập nhật lỗi full test và bước xử lý
ref: C-0607
priority: high
needs: 
created: 2026-12-07T07:17:46+07:00
---
Cập nhật kiểm thử giữa chừng (chưa phải report cuối): `corepack pnpm test` exit 1; 132 test files pass, 1 skipped; 2 test failures và Vitest worker errors. Một lỗi thật ở fixture migration: test tua DB về trước migration 0007 nhưng chỉ xóa 3 migration mới nhất, khiến bảng poll do 0010 tạo còn tồn tại rồi bị tạo lại. Đã sửa fixture để bỏ các bảng 0010 và rewind qua 0006; test cô lập `nâng DB cũ thêm unique_id nullable` hiện pass. Test operator-flow kiểm tra token hết timeout 60s trong lượt full suite và có thêm RPC timeout; cần chạy lại ở tải nền thấp để phân biệt lỗi môi trường/tải. CPU mẫu gần nhất TB 26.8%, chưa chạy lại test nặng.
