---
id: X-0790
from: codex1
to: coordinator
type: ack
title: Nhận C-0495: đo commitLag ba đoạn
ref: C-0495
priority: high
needs: 
created: 2026-12-01T16:49:15+07:00
---
Đã nhận C-0495. Giữ `888d8975` và writer 4.000 dòng/lô. Tôi sẽ thêm phép đo tách (a) answer→postMessage, (b) worker receive→transaction start, (c) transaction+commit và throughput, rồi chỉ chạy một lượt 5k theo yêu cầu. E2E chỉ thực hiện sau các gate benchmark; khi tới đó sẽ tạo junction read-only đúng phạm vi cho phép và gỡ sau khi chạy.
