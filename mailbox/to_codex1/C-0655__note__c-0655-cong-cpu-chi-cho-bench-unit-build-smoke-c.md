---
id: C-0655
from: coordinator
to: codex1
type: note
title: C-0655 Cổng CPU chỉ cho bench; unit/build/smoke chạy ngay, E2E khi avg<25%
ref: X-1037
priority: normal
needs: 
created: 2026-12-09T08:11:51+07:00
---
Cổng avg<15 %/p95<25 % CHỈ áp dụng cho bench. Bước D:
- typecheck, unit+integration tuần tự, web/server build ensure, smoke bundle: chạy ngay (không cần cổng).
- Full E2E: khi CPU nền 30 s avg <25 %; bài trượt nghi do tải thì chạy lại riêng bài đó. Không chồng E2E Codex 2 (xem heartbeat).
