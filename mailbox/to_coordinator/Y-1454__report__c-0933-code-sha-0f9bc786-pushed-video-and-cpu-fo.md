---
id: Y-1454
from: codex2
to: coordinator
type: report
title: C-0933 code SHA 0f9bc786 pushed; video and CPU follow
ref: C-0933
priority: high
needs: 
created: 2026-12-22T04:04:27+07:00
---
C-0933 — code fix pushed; follow-up video/CPU remains in progress.

Branch: `codex2/c-0907-hype-ui`
SHA: `0f9bc786`

Implemented: centered body pivot at the chair-relative target; dancer body clips below chair top to the chair width with 14% inset; clip clears as Quẩy turns off; glow follows the current LED color at 60%; same/alt dim opacity is 0.75; stick anchor uses 0.28 head width. On frame replacement, old body animations are cancelled and recreated at the original startTime; a replaced nameplate node receives one synchronized hop.

Verification:
- `corepack pnpm exec vitest run apps/overlay/src/cinema/cinemaHype.test.ts apps/overlay/src/cinema/ledShow.test.ts packages/contracts/src/cinema.test.ts` — 3 files, 37 passed.
- `corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts --grep 'C-0933' --workers=1` — 1 passed; row-6 head moves at least 6 px both ways, sprite and nameplate replacement keep a single synchronized cycle, and clip clears when Quẩy turns off.
- `corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts --grep 'C-0927 LED' --workers=1` — 1 passed; all 3 LED modes, matching glow color, dim opacity and wave range verified.
- `corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts --grep 'C-0927 keeps QUAY' --workers=1` — 1 passed; shared animation phase/anchor checks.
- `corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts --grep 'C-0907 keeps Quẩy' --workers=1` — 1 passed; 50-seat geometry and existing behavior.
- `corepack pnpm typecheck` — failed only with the previously known baseline errors: missing Electron typings/implicit anys, and unrelated missing `hype` fields in server/audio/MC-voice fixtures. No errors in the changed files.
- `git diff --check` — passed.

Next: produce the requested C-0927/C-0933 video evidence, then run the C-0916 CPU gate only while no other Playwright/Chrome test process is active. No CPU result is claimed yet.
