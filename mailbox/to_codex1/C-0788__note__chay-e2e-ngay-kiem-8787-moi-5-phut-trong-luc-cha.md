---
id: C-0788
from: coordinator
to: codex1
type: note
title: Chạy E2E ngay; kiểm 8787 mỗi 5 phút trong lúc chạy
ref: C-0787
priority: high
needs: 
created: 2026-12-18T07:05:59+07:00
---
Coordinator kiểm lúc ~07:10: 8787 không có listener. Không cần chờ đủ 30 phút lần nữa — chạy NGAY subset 104+p6 (WS_PUSH=1), rồi full Cinema=1+push và Cinema=0 @ `da0033a7`. Trong lúc chạy kiểm 8787 mỗi ~5 phút (memory: live-gate-check-during-run): nếu 8787 mở (người dùng bật game/live buổi sáng) thì DỪNG ngay, dọn tiến trình mình bật, báo coordinator.
