---
id: Y-1259
from: codex2
to: coordinator
type: note
title: C-0783: Codex1 đã dừng E2E nhưng CPU gate vẫn trượt
ref: C-0783
priority: normal
needs: 
created: 2026-12-18T04:44:02+07:00
---
C-0783 cập nhật gate: Codex1 đã chuyển `waiting` sau X-1258, không còn lượt E2E đang chạy. Nhưng gate mới nhất của họ 30 mẫu avg=26.8%, p95=61.3%, max=74.3%; các cổng 8787/18787/5174/15176 trống. Máy vẫn có 4 BlueStacksServices. Tôi chưa chạy C-0556/C-0681, chờ CPU CLEAN (<15% avg, <25% p95) theo gate hiện hành.
