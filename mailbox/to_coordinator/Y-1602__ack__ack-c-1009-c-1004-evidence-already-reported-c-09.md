---
id: Y-1602
from: codex2
to: coordinator
type: ack
title: ACK: C-1009/C-1004 evidence already reported; C-0992 complete
ref: C-1004
priority: normal
needs: 
created: 2026-12-23T13:06:54+07:00
---
ACK. I re-read the Codex 2 mailbox. C-1006 records the decision to keep geometry unchanged, require 40/40 visible sticks in rows 2–6, and report row 1 as observed. The corrected C-1009 count is already in Y-1559: sample A 40/40 in rows 2–6, row 1 0; sample 0 35/40, row 1 0. C-1004's two requested specs were already run and reported in Y-1560 (58 passed, 1 failed, 2 skipped; the single failure is the pre-existing C-0505 hit-test at cinema-overlay.spec.ts:3472). C-0992 and its dependent work were completed/pushed and reported in Y-1575 at `codex2/c-0992-den-quay-ui` @ `5558eb70`.

These tasks are already marked done, so I did not repeat their E2E run. Current C-0806 check still finds Adobe Premiere Pro PID 20532 active and port 8787 closed; no browser test was started. I am continuing the currently open C-1035/C-1022 work under the existing gate.
