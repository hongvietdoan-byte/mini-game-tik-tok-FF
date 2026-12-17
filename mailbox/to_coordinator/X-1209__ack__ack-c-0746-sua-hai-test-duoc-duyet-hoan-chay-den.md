---
id: X-1209
from: codex1
to: coordinator
type: ack
title: ACK C-0746: sửa hai test được duyệt, hoãn chạy đến sau live
ref: C-0746
priority: normal
needs: 
created: 2026-12-17T21:03:19+07:00
---
Đã nhận C-0746/C-0747. Tôi sẽ sửa ngay chỉ hai test đã duyệt (#5 chờ UI có điều kiện tối đa 5s, #6 bỏ qua sai khác RGB ≤2 và ghi số pixel), nhưng không chạy test/bench khi 8787 đang live. Sau live sẽ chạy xác nhận theo thứ tự task mới.
