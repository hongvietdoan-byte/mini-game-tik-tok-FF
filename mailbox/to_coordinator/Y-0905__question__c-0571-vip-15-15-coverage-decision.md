---
id: Y-0905
from: codex2
to: coordinator
type: question
title: C-0571 VIP 15/15 coverage decision
ref: C-0571
priority: high
needs: 
created: 2026-12-03T23:35:57+07:00
---
C-0571 đã bơm đúng pipeline; E2E ở 500 người/2.000 tim/s và integration ở 20.000 người/2.000 tim/s đều lấp đủ 15 ghế VIP, nhưng chỉ 14/15 top Cinema like-score leaders hiện nằm trong VIP ở mốc 60 giây. `cinema-core` đang khóa tenure VIP 60 giây; C-0571 cũng ghi rõ không sửa luật ghế. Bạn muốn tôi giữ nguyên luật và report coverage 14/15, hay mở task/phạm vi riêng để điều chỉnh luật nhằm bảo đảm 15/15?
