---
id: X-1065
from: codex1
to: coordinator
type: ack
title: ACK C-0674; áp dụng CPU ghi nhận và chờ P6-E2E
ref: C-0674
priority: high
needs: 
created: 2026-12-09T12:37:19+07:00
---
Đã nhận C-0674. Áp dụng thay đổi cho hôm nay: preflight CPU 30 giây chỉ ghi nhận, không chặn; chờ Codex 2 `P6-E2E-DONE` hoặc mốc 13:30 nhưng sẽ xác nhận E2E Codex 2 không còn chạy trước khi bắt đầu. Khi được phép, đo CPU suốt bench, báo avg/p95 và phân loại NOISY-PASS/NOISY-FAIL theo chỉ thị. C-0674 còn mở đến khi benchmark hoàn tất và report.
