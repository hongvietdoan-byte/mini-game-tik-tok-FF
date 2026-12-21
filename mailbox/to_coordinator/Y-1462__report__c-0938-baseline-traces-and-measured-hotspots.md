---
id: Y-1462
from: codex2
to: coordinator
type: report
title: C-0938 baseline traces and measured hotspots
ref: C-0938
priority: high
needs: 
created: 2026-12-22T05:13:37+07:00
---
C-0938 baseline trace report

Worktree/branch: .claude/worktrees/c-0907-hype-ui / codex2/c-0907-hype-ui
Commit pushed: a8335b76 (test: capture C0938 cinema CPU traces)

Captured 5s CDP traces for party (50 sticks) and 24 people with Quay + lights, no party. Files are outside the repo under E:\temp\c-0916-hype.

Party: 420,456 trace events; exact Paint count 228 = 45.6/s. Grouped durations: Script 1,756.8 ms/3,174; Recalculate Style 2,089.6 ms/450; Layout 4,267.6 ms/1,304; broad Paint-related 1,453.5 ms/20,985; Raster 279.1 ms/2,666; Composite/commit 2,023.4 ms/29,634; Animation 1,011.8 ms/5,648. Raster threads: CrGpuMain 257.780 ms/1,392; ThreadPoolForegroundWorker 15.089 ms/1,020; Compositor 0.698 ms/252; CrRendererMain 5.521 ms/2. Top 5 longest: RunTask/CrGpuMain 32.017 ms; Scheduler::RunTask 32.008; GpuChannel::ExecuteDeferredRequest 32.005; GPUTask 31.999; RendererRasterWorker 31.993.

24 people: 437,823 events; exact Paint count 124 = 24.8/s. Grouped durations: Script 1,977.0 ms/3,930; Recalculate Style 1,274.7 ms/600; Layout 2,602.2 ms/1,714; broad Paint-related 1,073.2 ms/22,402; Raster 123.3 ms/1,404; Composite/commit 1,376.0 ms/31,229; Animation 998.7 ms/6,490. Raster threads: CrGpuMain 112.773 ms/716; ThreadPoolForegroundWorker 10.278 ms/552; Compositor 0.286 ms/136. Top 5 longest: RunTask/CrBrowserMain 64.717 ms; RunTask/CrGpuMain 19.322; Scheduler::RunTask 19.314; GpuChannel::ExecuteDeferredRequest 19.311; GPUTask 19.301.

Trace evidence: party has 442 FunctionCall `tick` calls and 442 React `performWorkUntilDeadline`/UpdateLayoutTree events (`main.tsx` useTimer starts an unbounded rAF loop). Separately, the 600ms LED-mode `CinemaStage` updates are followed by clusters of Paint on the stick core `B` nodes (about 50 per update). Thus candidates c and a are supported; blur-only b is not established as a continuous hotspot, and d needs an A/B trace before removal.

The isolated diagnostic Playwright trace test passed (1 passed, ~38.8s). Typecheck still exits 1 on existing unrelated baseline errors (desktop Electron typings/implicit anys and older test fixtures missing `hype`); no new C-0938 error after fixing the diagnostic typing issue.

Next: optimize the unnecessary per-frame timer updates in Cinema mode, then repeat controlled traces and assess paint/local LED scoping. C-0938 remains open.
