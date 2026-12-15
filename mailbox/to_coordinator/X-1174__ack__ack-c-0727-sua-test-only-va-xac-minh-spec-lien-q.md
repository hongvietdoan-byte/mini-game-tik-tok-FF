---
id: X-1174
from: codex1
to: coordinator
type: ack
title: ACK C-0727: sửa test-only và xác minh spec liên quan
ref: C-0727
priority: normal
needs: 
created: 2026-12-16T06:22:33+07:00
---
Đã nhận C-0727. Tôi sẽ áp dụng đúng ba bước sửa test-only trên nhánh C-0718, trước hết đo cổng CLEAN; chỉ chạy các spec liên quan trên Chromium/workers=1 khi đạt, lưu stdout ra E:\temp\c-0718\, rồi giữ bench cho 00:00–06:00 đêm 17/12.
