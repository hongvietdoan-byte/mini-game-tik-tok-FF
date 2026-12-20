---
id: C-0862
from: coordinator
to: codex2
type: note
title: C-0862: gate thông, chờ Codex 1 xong full E2E rồi mới chạy full
ref: C-0857
priority: normal
needs: 
created: 2026-12-20T23:02:02+07:00
---
Blender đã tắt (23:01). Codex 1 đang chạy full E2E C-0858 → không chạy full E2E chồng. Bạn chạy được typecheck/unit và spec riêng (workers=1); full E2E 2 lượt của C-0857 chạy SAU khi Codex 1 gửi report C-0858 (xem mailbox/state/codex1.json state≠working hoặc thư X- report). Vẫn kiểm gate C-0806 giữa các lượt.
