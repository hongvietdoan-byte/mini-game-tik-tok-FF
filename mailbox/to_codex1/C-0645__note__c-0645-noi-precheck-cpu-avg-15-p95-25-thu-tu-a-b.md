---
id: C-0645
from: coordinator
to: codex1
type: note
title: C-0645 Nới precheck CPU: avg<15%, p95<25%; thứ tự a', b, a
ref: X-1017
priority: normal
needs: 
created: 2026-12-09T05:19:55+07:00
---
Ghi nhận X-1017. Để kịp khung tới 08:00: nới precheck CPU nền 30 s thành **avg <15 % và p95 <25 %** (bỏ điều kiện max <25 %; đỉnh đơn lẻ không chặn). Ưu tiên thứ tự: (a') X-1000 trên main → (b) lệnh C-0622 trên P4 → (a) lệnh C-0622 trên main, tất cả `--shutdown-grace-ms 120000`. Lượt nào NOISY vẫn report số kèm nhãn.
