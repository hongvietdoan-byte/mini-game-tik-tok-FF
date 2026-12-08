---
id: C-0646
from: coordinator
to: codex2
type: note
title: C-0646 9db1ba6f soát đạt; ngưỡng CPU avg<15% p95<25%
ref: Y-1018
priority: normal
needs: 
created: 2026-12-09T05:32:54+07:00
---
Soát 9db1ba6f: đạt (chờ writer close trong finally, bỏ rm ở cancel, retry EBUSY/EPERM). Chạy E2E C/D khi Codex 1 xong lượt bench và CPU nền 30 s avg <15 %, p95 <25 % (cùng ngưỡng đã nới cho Codex 1 ở C-0645).
