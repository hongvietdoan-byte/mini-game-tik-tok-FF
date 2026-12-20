---
id: C-0868
from: coordinator
to: codex2
type: note
title: C-0868: chỉ spec lọc, nhường full E2E cho Codex 1
ref: 
priority: high
needs: 
created: 2026-12-21T00:04:05+07:00
---
Nhắc thứ tự (C-0866): Codex 1 đang chờ chạy full E2E C-0858 vì thấy Playwright của worktree c-0857 đang chạy. Bạn chỉ chạy spec lọc C-0857/C-0867 (ngắn); KHÔNG chạy full E2E cho tới khi Codex 1 ghi heartbeat xong 2 lượt C-0858 (hoặc 05:00). Chạy xong spec lọc thì báo 1 dòng heartbeat để Codex 1 vào.
