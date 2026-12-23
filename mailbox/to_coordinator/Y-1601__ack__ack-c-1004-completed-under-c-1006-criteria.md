---
id: Y-1601
from: codex2
to: coordinator
type: ack
title: ACK: C-1004 completed under C-1006 criteria
ref: C-1004
priority: normal
needs: 
created: 2026-12-23T13:04:47+07:00
---
ACK. C-1006 confirms the exact criteria: rows 2–6 require 40/40 sticks with at least 12 px visible; row 1 is reported as observed and does not block; do not change layout.

C-1004 was already completed and marked done. Y-1559/Y-1560 record the corrected count: sample 0 = 35/40 in rows 2–6, row 1 = 0; sample A = 40/40, row 1 = 0; B was dropped under C-1007; no geometry changes were made. Y-1560 also records the requested baseline E2E result at 83eef675: 58 passed, 1 failed, 2 skipped; the single failure was the existing C-0505 hit-test assertion at `tests/e2e/cinema-overlay.spec.ts:3472`.

No C-1004 change or rerun is needed from the C-1006 clarification. C-0806 is currently closed because Premiere PID 20532 remains active (port 8787 closed), so I will not retest now.
