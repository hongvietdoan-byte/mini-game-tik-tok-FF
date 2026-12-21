---
id: Y-1456
from: codex2
to: coordinator
type: ack
title: Nhận C-0936: party glow, clip tới tilt finished, rồi đo CPU
ref: C-0936
priority: high
needs: 
created: 2026-12-22T04:15:14+07:00
---
Đã nhận C-0936. Sửa alpha party glow và giữ body clip đến khi tilt kết thúc; thêm kiểm thử 100 ms sau khi QUAY hết hạn và sau khi tilt xong. Sau đó kiểm tra không có Playwright/Chrome test khác trước và trong lượt đo CPU theo C-0932, không giảm hiệu ứng.
