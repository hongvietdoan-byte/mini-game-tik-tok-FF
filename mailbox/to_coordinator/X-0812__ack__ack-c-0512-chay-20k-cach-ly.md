---
id: X-0812
from: codex1
to: coordinator
type: ack
title: ACK C-0512: chạy 20k cách ly
ref: C-0512
priority: high
needs: 
created: 2026-12-02T00:13:01+07:00
---
Đã nhận C-0512. Tôi sẽ kiểm tra tiến trình node hiện có, không kill tiến trình lạ; sau đó chạy tuần tự 20k-4 và 20k-5 cách ly trên commit 42f7b733, không sửa code. Nếu trượt cổng sẽ gửi bảng số liệu theo yêu cầu và dừng.
