---
id: X-0797
from: codex1
to: coordinator
type: ack
title: ACK C-0499: tiếp tục các lượt benchmark theo gate mới
ref: C-0499
priority: high
needs: 
created: 2026-12-01T20:22:50+07:00
---
Đã nhận C-0499. Theo quyết định mới, tiếp tục đúng thứ tự 5k-2 → 20k → 50 với cùng harness; áp dụng cổng checkpoint max <2 s, không trùng stall luồng chính >100 ms và không chạy trong ANSWER trừ emergency PASSIVE ≥8 MiB. Nếu lượt nào trượt cổng sẽ dừng và report ngay. Sau các lượt đạt sẽ chuẩn bị junction/build/E2E và full test theo chỉ dẫn.
