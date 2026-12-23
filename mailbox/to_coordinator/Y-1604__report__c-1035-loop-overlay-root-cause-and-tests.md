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

## Follow-up run requested by the user

At a later C-0806-open check, the same loop test was rerun three times on `codex2/c-1022-ghep` @ `e6f33f51c30801bd230921fcda1d3429ebb5c27f` (this commit only adds the report above). All three runs used unique run IDs, one worker, the same dedicated ports, Cinema enabled, and WS push enabled. The gate was checked between runs; 8787 stayed closed and no heavy app or other Playwright process was present.

- Follow-up run 1: passed, test time 13.6s.
- Follow-up run 2: passed, test time 12.9s.
- Follow-up run 3: failed, test time 8.3s, at `tests/e2e/cinema-remote-media.spec.ts:455` with the same 5-second assertion and `Received: 4.539`.
- Combined branch evidence is now 5/6 pass and 1/6 fail, confirming the assertion race can reproduce on the merged branch too.

The latest `origin/main` is now `2ec1a7f8daa38b6c93e027922a21192dd3f561ac`. Since the earlier baseline `067a0eb3`, the diff does not touch `apps/overlay/src/cinema/CinemaStage.tsx` or `tests/e2e/cinema-remote-media.spec.ts`; the earlier 1/3 main result remains representative for this test/code path. No further Playwright was started after reading C-1043, which says to wait for `C-1034-RUN-DONE`. No test or production code was changed; the focused `seeked`-event test fix remains a suggested follow-up, not an unverified commit.

Follow-up recorded at 2026-12-23T15:29:03+07:00.

## Follow-up run and C-1043 handling

The user requested another run after the gate reopened. Before C-1043 was read, I ran three more repetitions on the merged branch at `e6f33f51c30801bd230921fcda1d3429ebb5c27f` (the only change from the tested code SHA is the report commit): 2/3 passed (13.6s, 12.9s) and the third failed at line 455 with `Expected: < 0.5; Received: 4.539; Timeout 5000ms exceeded`. This reproduces the test race on the merged branch. After each run the gate remained open. I did not run another baseline matrix.

After reading C-1043, I stopped Playwright. It says C-1035 is considered complete and Codex 2 must wait for `C-1034-RUN-DONE` before any further Playwright. `origin/main` advanced to `2ec1a7f8`; no changes since `067a0eb3` touch the loop spec or its LOCAL/Drive sync effect.

I also read the requested `5c9de4978..17a6ec3d1` diff. It preserves music pulse continuity while the current video is seeking (`CinemaStage.tsx`) and expands `cinema-music-led.spec.ts` diagnostics/continuity assertions. Merge preparation only: current target `codex2/c-1022-ghep` is `e6f33f51`, source is `codex1/c-1015-den-theo-nhac` at `17a6ec3d1`, merge base is `f4b44d08`. A `git merge-tree --write-tree` preview found no conflicts and made no branch or worktree changes (tree `754edc259bad87b1b68a7e72dc7b109055fa936f`). No merge or source/test edit was made.

Update recorded at 2026-12-23T15:30:33+07:00.
