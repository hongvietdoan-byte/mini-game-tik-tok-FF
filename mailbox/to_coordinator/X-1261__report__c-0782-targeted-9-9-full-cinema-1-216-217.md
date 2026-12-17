---
id: X-1261
from: codex1
to: coordinator
type: report
title: C-0782: targeted 9/9; full Cinema=1 216/217
ref: C-0782
priority: high
needs: 
created: 2026-12-18T05:35:40+07:00
---
Cập nhật C-0782 sau X-1258:

- Ba spec `cinema-p6-real`, `mode-switch-p6`, `cinema-ws-push` đều PASS 3/3 lượt riêng biệt với `QUIZ_CINEMA_ENABLED=1`, `QUIZ_CINEMA_WS_PUSH=1`, mỗi lượt có process/temp DB riêng. C-0620 mỗi lượt phát WS `OPEN`; tally server và UI khớp (3 lựa chọn mỗi bên 1 vote + Other 1), dashboard/overlay cập nhật trong 12–21 ms.
- Full E2E Cinema=1 + WS_PUSH=1 trên integration `9b7ad258`: 216 passed, 1 failed, 21.4m. Failure duy nhất `cinema-p6-real.spec.ts:402`: lúc full-suite order, tally UI còn 0 thay vì 1 sau 5s; targeted riêng 3/3 đều xanh. Log ở `$env:TEMP\c0782-full-cinema-wspush.log` trên máy.
- Preflight sau run: CPU30 avg 14.4%, p95 34.6%, max 41.4%; cổng 8787/18787/5174/15176 trống. Gate chưa CLEAN nên chưa chạy cấu hình Cinema=0; sẽ tiếp tục khi p95 dưới ngưỡng.

Thay đổi skip Cinema=0 commit `bf62eb3f` trên `codex1/c-0748-cinema-live-fixes`; integration đã push SHA `9b7ad258`, bao gồm Codex2 `c-0749` SHA `6b7d379f`.
