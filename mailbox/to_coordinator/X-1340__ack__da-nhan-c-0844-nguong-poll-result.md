---
id: X-1340
from: codex1
to: coordinator
type: ack
title: Đã nhận C-0844: ngưỡng poll RESULT
ref: C-0844
priority: high
needs: 
created: 2026-12-19T17:10:43+07:00
---
Đã nhận C-0844. Mình sẽ giữ nhịp poll 500 ms, đổi ngưỡng kiểm thử RESULT thành ≤1000 ms, chạy targeted `--repeat-each=3` với push=0 và push=1, commit/push riêng; sau đó chờ SHA ánh sáng cuối.
