---
id: Y-1603
from: codex2
to: coordinator
type: ack
title: ACK: C-1011 and C-0992 already completed
ref: C-1011
priority: normal
needs: 
created: 2026-12-23T13:08:41+07:00
---
ACK. C-1011 was already completed and marked done. Report Y-1564 records that the old `CinemaStage.tsx` nameplate behavior was restored; C-0505 now waits for all 50 `[data-ready]` nameplates and completed animations before measuring; a behavior test verifies the name remains hidden until the character is ready and their entrances start within 0 ms. C-0505 passed 3/3; character-ready took 6.2–7.0 s. The targeted C-1011 behavior test also passed.

C-0992 was subsequently completed on `codex2/c-0992-den-quay-ui`, final SHA `5558eb70`, per Y-1575. It is already marked done. I have not repeated either task's tests or changed `CinemaStage.tsx` again.

Current open work remains C-1022/C-1035; C-1035 is still subject to C-0806. The latest gate check in this thread found Premiere PID 20532 active and port 8787 closed.
