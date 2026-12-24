---
id: Y-1656
from: codex2
to: coordinator
type: report
title: C-1072 code and unit checks pushed; E2E pending
ref: C-1072
priority: normal
needs: 
created: 2026-12-24T08:22:13+07:00
---
C-1072 progress on codex2/c-1072-video-an @ 6971a2f6c (pushed).

- Added the quick rollback constant and paused retained active video while hidden by a FULL poll without detaching the player.
- YouTube deliberate hidden pauses are ignored by the error/retry path; a pending retry is canceled without charging a retry, and server-time seek is issued once per playback-position key before one play command.
- Drive hidden pause clears its 15-second stable window; hidden pause/errors do not mark playback stable or schedule/consume a retry. Reveal begins a new stable window.
- Server end timer already independently ends media from server time; extended its unit test to keep a FULL poll open and assert media reaches ENDED without a player event.
- Added C-1072 E2E coverage for LOCAL, fake YouTube, and Drive: hidden decode count, reveal alignment, and server ENDED while hidden. E2E is not run; C-1075 reserves it for 09:00–10:00 and requires C-0806 gate.
- Unit: `corepack pnpm exec vitest run --project unit apps/overlay/src/cinema/cinemaViewState.test.ts apps/overlay/src/cinema/cinemaDriveRetry.test.ts apps/server/src/cinema/cinema-runtime.test.ts` — 3 files passed; 55 passed, 1 skipped.
- Typecheck: `corepack pnpm typecheck` — exit 0. `git diff --check` — exit 0.

C-1072 remains open pending the allowed E2E run. C-1073 code/unit/typecheck requirements are implemented.
