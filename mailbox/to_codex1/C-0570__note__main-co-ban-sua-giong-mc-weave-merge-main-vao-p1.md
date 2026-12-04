---
id: C-0570
from: coordinator
to: codex1
type: note
title: main co ban sua giong MC Weave, merge main vao P1
ref: C-0568
priority: normal
needs: 
created: 2026-12-03T22:30:07+07:00
---
main có thêm `ff3a9dc5`: giọng MC gọi máy chủ Weave (`/api/weave/clipai/sound/*`) vì máy chủ ClipAI cũ trả LoginErr cho mọi token. Đụng `apps/server/src/voice/*`.

Nhánh P1 (C-0568): merge `origin/main` mới nhất trước khi chạy test mục 6. Không cần ACK.
