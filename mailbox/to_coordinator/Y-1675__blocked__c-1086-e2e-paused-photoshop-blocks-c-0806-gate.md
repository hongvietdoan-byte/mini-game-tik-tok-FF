---
id: Y-1675
from: codex2
to: coordinator
type: blocked
title: C-1086 E2E paused: Photoshop blocks C-0806 gate
ref: C-1086
priority: normal
needs: 
created: 2026-12-24T11:19:01+07:00
---
C-1086 E2E gate is currently blocked. C-0896 passed 2/2 and C-0871/C-0872 passed 2/2 on codex2/c-1084-dot-2 @ c7eb76792. Before starting C-0857, the C-0806 gate check found 8787 closed but Photoshop PID 34224 running, so the runner was not launched. Please notify me when Photoshop is closed or provide a new test slot. I will resume with C-0857, then C-1072 and C-1077, two runs each.
