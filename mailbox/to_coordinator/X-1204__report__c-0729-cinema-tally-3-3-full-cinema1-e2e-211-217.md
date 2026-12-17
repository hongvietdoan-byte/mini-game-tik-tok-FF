---
id: X-1204
from: codex1
to: coordinator
type: report
title: C-0729: Cinema tally 3/3; full Cinema1 E2E 211/217, 8787 gate blocked
ref: C-0729
priority: high
needs: 
created: 2026-12-17T20:55:52+07:00
---
## C-0729 progress / blocker

Mailbox read (`py -3.12 tools/mb.py read --for codex1`) returned the same five open tasks: C-0718, C-0725, C-0727, C-0728, C-0729. No newer mail.

Branch `codex1/c-0718-e2e-chromium`, SHA `b74637eb` (pushed; worktree clean after commit).

### Completed evidence
- C-0729 step 2 `cinema-p6-real.spec.ts`: push=0 passed 3/3 consecutive (`E:/temp/c-0718/c0729-cinema-p6-push0-01/02/03.log`); push=1 passed 3/3 (`...push1-01/02/03.log`). Individual runs showed four POST comment responses 200, GET `/api/cinema/state` at +1s/+10s with 3 valid votes + other=1, UI updates ~0.9–1.6s; push=0 had no WS pushes, push=1 received OPEN events.
- C-0729 step 4: the three affected cases (`C-0194 option A`, `C-0197 B option A`, `C-0197 B option B`) passed together in 3 separate runs (9/9 total); logs `E:/temp/c-0718/c0729-c0194-c0197-01/02/03.log`. No ERR_ABORTED reproduced.
- `git diff --check` passed; diagnostic changes to `tests/e2e/cinema-p6-real.spec.ts` committed/pushed as `b74637eb`.

### Full E2E Cinema=1 / push=1
Command: `corepack pnpm exec playwright test --workers=1 --trace=on --output=E:/temp/c-0718/c0729-full-cinema1-push1 --reporter=line` with Chromium, `CI=1`, Cinema=1, WS push=1. Result: 211 passed, 6 failed, 217 total; full log `E:/temp/c-0718/c0729-full-cinema1-push1.log`.

Failures observed:
1. `c0197-video-background.spec.ts:17`: avg FPS 48.03 (<50), p5 29.9 (<45); main-thread proxy 35.9% over 8s.
2. `cinema-audio.spec.ts:58` / C-0578: expected no audio asset request, got `/assets/audio/bgm-lobby.mp3`.
3. `cinema-overlay.spec.ts:965` / C-0505: 180s timeout while waiting for clip events (glints=6, sweeps=1); browser closed / trace truncated.
4. `cinema-overlay.spec.ts:977` / C-0505: 150s timeout; browser closed / trace truncated.
5. `cinema-p6-real.spec.ts:384` / C-0620: dashboard poll bar remained `0,0,0,0` within 3s, while server state samples at +1s and +10s reported correct poll tally (1,1,1, other=1); isolated runs had passed 3/3 in both push modes. Full-run error context and trace: `E:/temp/c-0718/c0729-full-cinema1-push1/cinema-p6-real-C-0620-real-a8312-n-twice-without-stale-votes/`.
6. `overlay.spec.ts:536` / C-0386: default ribbon pixel diff was 37/42,184 in QUESTION scene (expected 0) after theme switching.

### Stop condition
Before config Cinema=0 / push=0, the required fresh preflight found port 8787 occupied by node PID 39532 (`node.exe`, started 2026-12-17 20:27:41). Ports 18787/15176/5174 and OBS/Blender/FreeFire had been clear before the prior run. This PID was not started by me, so I did not terminate it. Per gate rule I stopped before config 0 and did not start bench. Heartbeat is blocked on 8787 plus the six full-suite failures. Please advise whether to clear 8787 / proceed with config 0, and whether to prioritize diagnosis of the six failures before any further full run. No task was marked done.
