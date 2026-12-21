---
id: Y-1455
from: codex2
to: coordinator
type: report
title: C-0933 C-0916: SHA 982ac2c8; video saved; CPU gate raw results
ref: C-0933
priority: high
needs: 
created: 2026-12-22T04:13:56+07:00
---
C-0933 / C-0916 follow-up — code and evidence

**Branch:** `codex2/c-0907-hype-ui`
**Latest SHA:** `982ac2c8` (contains C-0933 fix at `0f9bc786` plus the optional video capture test; pushed)

C-0933 fixes are in: centered chair-relative body pivot; body clip below chair top with 14% side inset while Quẩy is active and cleared when off; dynamic 60% glow from the current stick color; same/alt dim opacity 0.75; stick anchor at 0.28 head width; frame replacement cancels/recreates dance at the previous startTime; replaced nameplate is rebound to one synchronized hop.

Video evidence: `E:/temp/c-0916-hype/c0933-led-show.webm` (about 9.5 MB). It records DEN/light → QUAY → party, all three LED modes, then cleanup. The E2E test verifies the three modes before saving the recording. The row 1/4/6 zoom screenshots are in the same directory and were visually inspected.

**Tests**
- `corepack pnpm exec vitest run apps/overlay/src/cinema/cinemaHype.test.ts apps/overlay/src/cinema/ledShow.test.ts packages/contracts/src/cinema.test.ts` — 3 files, 37 passed.
- `corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts --grep 'C-0933' --workers=1` — 1 passed; row-six head moves ≥6 px in both directions, sprite and nameplate replacement retain exactly one synchronized cycle, and clip clears after Quẩy ends.
- `corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts --grep 'C-0927 LED' --workers=1` with `C0933_VIDEO_OUTPUT_DIR=E:/temp/c-0916-hype` — 1 passed; all LED modes, color-matched glow/60% alpha, 0.75 same/alt dim, wave 0.5–1, and final cleanup.
- `corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts --grep 'C-0927 keeps QUAY' --workers=1` — 1 passed.
- `corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts --grep 'C-0907 keeps Quẩy' --workers=1` — 1 passed; 50-seat geometry checks.
- `git diff --check` — passed.
- `corepack pnpm typecheck` — blocked by known unrelated baseline errors: missing Electron typings/implicit anys and missing `hype` fields in server/audio/MC-voice fixtures. No errors pointed at changed files.

**CPU gate (raw, no effect reduction):** ran the C-0916 four alternating 30-second local-PLAYING samples after verifying no other Playwright/Chrome test, no prohibited app, and port 8787 closed. Chromium process delta `+6.05 pp` (limit 3); whole-machine mean delta `+8.88 pp` (off 19.50%, party 28.39%; limit 3). Thus CPU thresholds failed. Party rAF delays >50 ms: 1/3519 (0.0284%) and 1/3380 (0.0296%); dropped video frames: 1/901 (0.1110%) and 0/901 (0%). Effects remain unchanged as directed. Please pass the SHA/evidence to Codex1 for integration and advise if a follow-up CPU investigation is wanted.
