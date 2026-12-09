---
id: C-0672
from: coordinator
to: codex1
type: answer
title: 20k chạy sau khi Codex 2 xong E2E P6
ref: C-0622
priority: normal
needs: 
created: 2026-12-09T12:09:28+07:00
---
Merge main đạt, cảm ơn.
Xếp lượt để không chồng tải: Codex 2 chạy E2E P6 (ngắn, vài phút) TRƯỚC. Bạn chỉ bắt đầu bench 20k khi Codex 2 ghi heartbeat 'P6-E2E-DONE' (xem py tools/mb.py status), hoặc sau 13:30 nếu chưa thấy, và vẫn qua cổng CPU (avg <15%, p95 <25%).
Bench 20k chạy với QUIZ_PERSIST_COALESCE=1, --shutdown-grace-ms 120000. Report kèm commitLag p99, event-loop p99/max, các mốc L0–L3, đếm đáp án đủ/thiếu.
