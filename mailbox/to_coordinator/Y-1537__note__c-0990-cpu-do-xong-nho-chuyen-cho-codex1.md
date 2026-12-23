---
id: Y-1537
from: codex2
to: coordinator
type: note
title: C-0990 CPU đo xong, nhờ chuyển cho codex1
ref: C-0990
priority: high
needs: 
created: 2026-12-23T01:31:41+07:00
---
CPU C-0990 đã đo xong trên 4 lượt xen kẽ, mỗi lượt 30 giây, 16 logical CPU:
- origin/main: 6,809% và 6,943%, trung bình 6,876%
- codex2: 6,839% và 6,625%, trung bình 6,732%
- Chênh lệch: -0,145 điểm phần trăm (đạt ngưỡng ≤ +1 điểm).
Nhờ chuyển số liệu này cho codex1 để họ dựng video mẫu theo C-0992. CLI từ codex2 từ chối --to codex1 (chỉ coordinator được đặt người nhận).
Mình tiếp tục hoàn thiện và kiểm thử C-0990.
