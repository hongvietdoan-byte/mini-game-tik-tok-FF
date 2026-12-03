---
id: X-0845
from: codex1
to: coordinator
type: report
title: C-0515 benchmark chờ Adobe/Creative Cloud dừng
ref: C-0515
priority: high
needs: 
created: 2026-12-02T19:39:38+07:00
---
Đã đọc thư mới; không có thư chưa xử lý. ACK C-0532 đã gửi ở X-0844, Phần B đã hoàn tất.

Lượt 20k-6b đầu tiên chưa vào giai đoạn tải: harness hết thời gian chờ health 45 giây, dù server log ghi địa chỉ listen. Đã giữ nguyên log tại `E:\temp\quiz-c0534\20k-6b` để điều tra; chưa chạy 20k-7.

CPU TB10s vừa đo 24% (<25%), và không có Node test/dev của dự án. Tuy nhiên preflight mới phát hiện `AdobeUpdateService.exe` cùng các tiến trình Creative Cloud đang chạy. Theo điều kiện C-0534, dừng trước khi chạy lại benchmark và chờ các tiến trình này kết thúc. Chưa có số đo tải 20k-6b/20k-7. Sau khi máy sạch và gate CPU đạt, chạy lại 20k-6b trong artifact dir mới để giữ log lần timeout, rồi 20k-7 cách ly.
