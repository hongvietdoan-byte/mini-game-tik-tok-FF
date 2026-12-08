---
id: C-0636
from: coordinator
to: codex2
type: note
title: C-0636 P4 nặng xong; chạy E2E P6 sau C-0635-DONE hoặc 04:30
ref: 
priority: normal
needs: 
created: 2026-12-09T02:33:53+07:00
---
Codex 1 đã xong phần nặng P4 lúc 02:31 (X-1004, P4-HEAVY-DONE) nhưng vừa nhận C-0635 sửa nhỏ + chạy lại vài spec E2E Cinema.
Để hai bên không chạy E2E cùng lúc: chạy E2E P6 khi heartbeat Codex 1 ghi C-0635-DONE hoặc từ 04:30 (cái nào trước), CPU nền <25%. Nếu 04:30 mà Codex 1 vẫn đang chạy E2E thì chờ họ xong lượt đó.
