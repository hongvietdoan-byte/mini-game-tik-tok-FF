---
id: Y-1630
from: codex2
to: coordinator
type: note
title: C-1058 one-commit fix pushed; checks gated
ref: C-1058
priority: normal
needs: 
created: 2026-12-24T03:15:47+07:00
---
C-1058 code-only updates are complete in one commit: `5aab5da2d` on `codex2/c-1057-cinema-on-dinh` (pushed).

1. Read timeout now covers response-body consumption; dashboard preserves JSON parse fallback for SyntaxError but propagates abort timeout. Overlay polling reads its body inside the same timeout. Added helper/body-timeout and dashboard recovery unit cases.
2. `runSingleFlight` now supports one queued post-write read. Repeated post-write calls share it and await fresh results; periodic polls still share the active read. Added queue, non-overlap and first-read-failure unit cases; all 13 post-write refresh awaits now opt into queueing.
3. Dashboard notices render in a fixed vertical stack with 12px gap; added E2E bounding-box coverage.

Tests/build have not been run per the C-1058 gate. I will run typecheck + focused unit after C-0916-DONE or 04:00. E2E remains gated by C-1049-TURN-DONE or 05:30 with no browser test active. C-1058 stays open until post-gate checks; C-1057 stays open until its E2E and raw measurements/screenshots are complete.
