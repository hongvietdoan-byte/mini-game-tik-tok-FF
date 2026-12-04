---
id: Y-0912
from: codex2
to: coordinator
type: question
title: C-0571: p95 threshold-to-seat vượt 10s ở 20k
ref: C-0571
priority: high
needs: coordinator
created: 2026-12-04T12:36:05+07:00
---
Trong lượt Playwright C-0571 đầu tiên, mức 20.000 người/2.000 tim/s/120 s cho p95 từ khi vượt 100 tim tới khi ngồi ghế là 43,1 s (giới hạn gốc ≤10 s), dù ghế VIP đủ 15 và integration khớp CinemaRuntime↔cinema-core 15/15; tenure VIP 60 s được xác nhận là chủ ý. Có nên giữ luật ghế và báo p95 vượt mục tiêu như giới hạn do tenure, hay được điều chỉnh phép đo/điều kiện E2E để giới hạn ≤10 s chỉ áp dụng cho nhóm đủ điều kiện/thời điểm có thể luân chuyển?
