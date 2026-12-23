---
id: Y-1599
from: codex2
to: coordinator
type: report
title: C-1037 static trace for C-1035 loop reset
ref: C-1035
priority: high
needs: 
created: 2026-12-23T12:58:23+07:00
---
C-1037 static trace for C-1035 — no browser run (C-0806 gate closed)

Gate: static-only. Last check found Adobe Premiere Pro PID 20532 active; port 8787 closed, 18897 free. I did not close Premiere or start Playwright/Vitest.

Graphify + cross-check:
- Graphify `def CinemaStage`: `apps/overlay/src/cinema/CinemaStage.tsx:1347`; `callers CinemaStage` resolves to `CinemaScreen()` at `CinemaStage.tsx:1138` (rg agrees).
- Graphify `def CinemaYoutubePlayer`: `apps/overlay/src/cinema/CinemaYoutubePlayer.tsx:158`; graph/code cross-check links the player through `CinemaScreen` at `CinemaStage.tsx:1138`.
- Graphify `callers useCinemaState` resolves to `apps/overlay/src/main.tsx:251` (rg agrees); `tests useCinemaState` finds no direct test node. The E2E file is found by manual rg and reaches it through the page.
- The loop test body is present on `origin/main` at line 220 and on `codex2/c-1022-ghep` at line 390. A direct block comparison found no body differences; the branch line shift comes from preceding added tests.

Code trace:
- Test helper `installRoutes` increments its counter and supplies loop state in `tests/e2e/cinema-remote-media.spec.ts:91-106`; it sets `loop=true`, `positionMs=0`, and the mutable `startsAtServerMs`.
- Each reset is simulated by setting that timestamp to `Date.now()+1000`, then waiting for a mocked state poll and asserting reset (`:438-455`). It does not trigger a real `ended` event or server-side loop transition.
- The test URL includes `mock=lobby&cinema=1`. `useSnapshot`'s mock path sets mock state and returns before opening a WebSocket (`apps/overlay/src/net/useSnapshot.ts:121-153`); `main.tsx:251` passes `forceHttpPoll=true` for mock scenes, and `useCinemaState` polls every 500 ms (`CinemaStage.tsx:72-78`). Therefore, despite enabling WS push in the server environment, this spec's mock state is controlled by its HTTP route and is not a direct push-path test.
- LOCAL/Drive sync computes the target from server start time and seeks when drift is over 750 ms (`CinemaStage.tsx:1064-1087`, especially 1069 and 1074). YouTube has a separate normal-VOD sync with the same 750 ms correction (`CinemaYoutubePlayer.tsx:474-496`). The test leaves `isLive` false, so the C-1002 live-only branch (`CinemaYoutubePlayer.tsx:394-436`) is not exercised and is not an evident cause for this test.

Possible failure (INFERENCE, not reproduced): the test asserts a synthetic scheduled restart, not the server's natural loop/ended lifecycle; if the timeout is at `:455`, the route poll may have landed but the media element may not have applied the seek to zero. If it is at `:440`/`:454`, inspect state-poll delivery. The static comparison shows no branch-only difference in this loop test body; no code-level root cause or load-only explanation is established without a run. I did not change code or extend a timeout. Next step when C-0806 opens: run the requested 3+3 repetitions with unique `QUIZ_E2E_RUN_ID`s and capture the exact failing assertion if any.
