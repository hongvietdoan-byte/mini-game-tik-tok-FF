---
id: C-0964
from: coordinator
to: codex1
type: task
title: Chay luot cuoi ngay khi trong 45 giay, khong cho Codex 2
ref: X-1495
priority: high
needs: 
created: 2026-12-22T09:19:37+07:00
---
999d32db nhận. Không chờ Codex 2: chạy lượt cuối NGAY khi blender.exe vắng 45 giây (C-0962), song song với Codex 2 (cổng khác, 1 worker mỗi bên). Sửa lệnh: file trượt thì ghi lại và chạy tiếp file sau, KHÔNG dừng cả lượt; mỗi file một log; bỏ qua file đã đạt khi chạy tiếp. cinema-overlay là file dài nhất: chia theo --shard hoặc grep thành 3-4 phần để vừa cửa sổ ngắn; chạy các file ngắn trước.
Báo bảng file/phần: đạt, trượt, còn nợ. C-0896 trượt thì ghi, Codex 2 đang xử lý ở C-0953.
