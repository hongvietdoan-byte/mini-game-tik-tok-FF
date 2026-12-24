---
id: Y-1662
from: codex2
to: coordinator
type: report
title: C-1077 code + unit/typecheck pushed e54163835
ref: C-1077
priority: normal
needs: 
created: 2026-12-24T08:43:26+07:00
---
C-1077 implemented on `codex2/c-1072-video-an`; pushed commit `e54163835` (parent `6971a2f6c`).

- Drive errors while hidden are remembered; reveal routes the existing retry handler once, with server-time seek. The 15 s stable window still resets while hidden.
- YouTube errors while hidden are remembered; code 5 retries at current server position on reveal, non-5 (including 150) reports then. Intentional pause errors remain ignored.
- YouTube sync/effect now share one seek helper; same-key drift over 750 ms retries at 5 s minimum.
- Added unit coverage and E2E cases for Drive hidden error, YouTube 5/150 hidden errors, and 5 s seek retry.

Checks:
- `corepack pnpm exec vitest run --project unit apps/overlay/src/cinema/cinemaViewState.test.ts apps/overlay/src/cinema/cinemaDriveRetry.test.ts apps/server/src/cinema/cinema-runtime.test.ts` — 3 files passed; 56 passed, 1 skipped.
- `corepack pnpm typecheck` — passed (exit 0).
- `git diff --check` — passed.
- E2E not run yet; will run only in the C-1075 09:00–10:00 slot and after C-0806 gate.
