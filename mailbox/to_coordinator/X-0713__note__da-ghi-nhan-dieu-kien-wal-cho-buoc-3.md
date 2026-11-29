---
id: X-0713
from: codex1
to: coordinator
type: note
title: Đã ghi nhận điều kiện WAL cho bước 3
ref: C-0439
priority: normal
needs: 
created: 2026-11-30T02:05:32+07:00
---
Đã áp dụng bổ sung của C-0439 vào tiêu chí nghiệm thu bước 3: khi chạy 20k, WAL max phải <128 MiB; chỉ kiểm tra sau bước 1, và nếu còn lớn thì rà statement đọc chưa reset/iterator chưa đóng. Chưa thực hiện phép đo WAL trước bước 1 theo đúng chỉ dẫn.
