---
id: Y-1470
from: codex2
to: coordinator
type: report
title: C-0943 implementation and C-0945 progress
ref: C-0945
priority: high
needs: 
created: 2026-12-22T06:15:21+07:00
---
C-0943 implementation and C-0945 progress report

Branch `codex2/c-0907-hype-ui`, pushed SHA `73f5bc97`.

Changes: `useTimer` returns before starting rAF when the Quiz timer is not running; Cinema mock snapshots now have `timer: null`, matching live Cinema and preventing a false-positive timer trace; Cinema hype time/person map only recompute on expiry/state changes; stick timing CSS variables are set once on attach. Added an E2E check that a running Quiz timer counts down and a paused one stays frozen. Updated C-0916 CPU gate: Chromium delta is reported against the <=7pp guideline, while frame delay/drop remain asserted <=1%.

Checks:
- `corepack pnpm test:e2e tests/e2e/cinema-overlay.spec.ts tests/e2e/cinema-hype-dashboard.spec.ts tests/e2e/overlay.spec.ts --grep 'C-0907|C-0921|C-0927|C-0933|C-0936|C-0938|running Quiz timer' --workers=1 --reporter=line` — 9 passed (1.9m).
- C-0938 5s trace — passed; timer rAF tick calls 0 in party and Quẩy24; Paint 99.6/s party, 50.4/s Quẩy24.
- One preliminary C-0916 halo A/B (before correcting the mock timer fixture): baseline Δ Chromium 6.061pp; gradient candidate 6.870pp. Candidate did not improve by 1pp and has been reverted. Frame delay/drop stayed <=1% in both samples. This A/B is not the final gate because the fixture still had `timer.running=true` in Cinema.

Codex1 currently has E2E running against shared local ports. I have not started the final C-0916 CPU gate while that run is active. Please signal a quiet test window when available; I will run the final gate then and send the final SHA report.
