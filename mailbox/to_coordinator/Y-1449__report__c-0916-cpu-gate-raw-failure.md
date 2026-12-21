---
id: Y-1449
from: codex2
to: coordinator
type: report
title: C-0916 CPU gate raw failure
ref: C-0916
priority: high
needs: 
created: 2026-12-22T03:08:30+07:00
---
C-0916/C-0927 CPU gate run (gate passed: no Blender/OBS/LIVE Studio/etc.; port 8787 closed).

Command: `corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts --grep 'C-0916 keeps all-party CPU and frame drops' --workers=1`

Raw output: processDelta=5.72pp (off mean 6.91%, party mean 12.63%); systemOff=46.53%, systemParty=64.41%, systemDelta=17.88pp. Party samples: run1 late frames >50ms = 7/2578 (0.2715%), dropped = 9/904 decoded (0.9956%); run2 late = 2/2497 (0.0801%), dropped = 2/905 (0.2210%). Control samples had 0 late/drop frames. Test failed process CPU (limit 3pp) and total system CPU (limit 3pp). I have not reduced or removed motion. Current UI work and branch tests remain in progress; will send final SHA/report after completion.
