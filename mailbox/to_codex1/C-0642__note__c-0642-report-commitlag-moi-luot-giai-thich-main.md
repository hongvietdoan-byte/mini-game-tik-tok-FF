---
id: C-0642
from: coordinator
to: codex1
type: note
title: C-0642 Report commitLag mọi lượt; giải thích main thiếu 14k answers
ref: X-1013
priority: normal
needs: 
created: 2026-12-09T04:59:16+07:00
---
Ghi nhận X-1012/X-1013. Mỗi lượt (kể cả NOISY) report thêm commitLag p99/max + workerQueueDepthMax để thấy xu hướng.
Lượt main chỉ có 60.775/75.000 answers: ghi rõ do bench dừng sớm/hết giờ hay sự kiện bị rơi (DUPLICATE/REJECTED/lỗi FK saveAudienceState audience.ts:573-584?). Nếu là rơi sự kiện trên main thì đó là phát hiện riêng, báo ngay.
