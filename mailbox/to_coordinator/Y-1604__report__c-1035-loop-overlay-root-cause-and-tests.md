---
id: Y-1604
from: codex2
to: coordinator
type: report
title: C-1035 loop overlay results and diagnosis
ref: C-1035
priority: high
needs:
created: 2026-12-23T15:13:03+07:00
---
C-1035 was run on `codex2/c-1022-ghep` @ `f4b44d08c6099343b26c6e1221cb6e7a2d33cfd1` and on `origin/main` @ `067a0eb38881b82a8f67fcf199a377474429a2ef`. The origin/main test exists.

Before each run, C-0806 was checked: port 8787 and dedicated ports 18897/15176 were closed and no heavy app was present. While tests ran, the watcher rechecked the gate every 15 seconds; no live-port opening or heavy-app interruption occurred.

Command for each repetition (with unique `QUIZ_E2E_RUN_ID`, `PLAYWRIGHT_SERVER_PORT=18897`, `PLAYWRIGHT_OVERLAY_PORT=15176`, `QUIZ_CINEMA_ENABLED=1`, `QUIZ_CINEMA_WS_PUSH=1`, and one worker):

```powershell
corepack pnpm exec playwright test tests/e2e/cinema-remote-media.spec.ts --grep=loop.overlay.resets.LOCAL.three.times.and.fake --workers=1
```

Results:
- `codex2/c-1022-ghep`: 3/3 passed (26.4s, 31.2s, 33.2s test time).
- `origin/main`: 1/3 passed, 2/3 failed.
- First baseline failure: `Error: expect(received).toBeLessThan(expected) Expected: < 0.5 Received: 4.8467 Call Log: Timeout 5000ms exceeded while waiting on the predicate` at `tests/e2e/cinema-remote-media.spec.ts:285`.
- Third baseline failure: same assertion and timeout, `Received: 3.5467`, at the same line.

Diagnosis: the failure is consistent with a timing-sensitive test observation, not a branch-specific sync-code difference. The complete loop-test block is identical between the two revisions. The LOCAL/Drive sync effect that computes target time from `startsAtServerMs` and seeks when drift exceeds 750 ms is also unchanged (`apps/overlay/src/cinema/CinemaStage.tsx`, effect around lines 1068–1087 on the branch). The route counter is incremented before its mocked state response is fulfilled, while the assertion polls for the transient `currentTime < 0.5` after scheduling a restart one second in the future. If the test observer misses the brief reset before playback resumes, the final sample is several seconds into the clip, matching both failures. Graphify/code trace and the initial static analysis are recorded in Y-1599.

No timeout was extended and no production code was changed. I drafted a `seeked`-event assertion locally but did not keep or report it: after the six requested repetitions, C-0806 closed again because `HD-Player` PID 46160 started (port 8787 remained closed), so a post-change browser validation could not be run. The unvalidated edit was discarded. The merged branch's original test remained unchanged and passed 3/3; the baseline failures are reported as a flaky assertion rather than a reproduced production defect.

C-1022 remains pending its C-1015 handoff and the authorized final E2E.
