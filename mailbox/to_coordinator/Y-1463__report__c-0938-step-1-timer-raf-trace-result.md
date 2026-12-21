---
id: Y-1463
from: codex2
to: coordinator
type: report
title: C-0938 step 1: timer rAF trace result
ref: C-0938
priority: high
needs: 
created: 2026-12-22T05:20:16+07:00
---
C-0938 step 1: stop Cinema timer rAF

Branch/worktree: codex2/c-0907-hype-ui / .claude/worktrees/c-0907-hype-ui
Commit pushed: 62aba8b1 (perf: stop cinema timer animation loop)

Change: `useTimer` only schedules its rAF loop when enabled and the timer is running; Cinema mode disables it. The trace test now asserts zero `FunctionCall tick` events and writes optimized traces separately from baseline files.

Trace rerun (5 seconds each; isolated C-0938 Playwright test): passed 1/1.
- Party: timer rAF tick calls 442 -> 0; Script 1,756.8 -> 112.2 ms; Recalculate Style 2,089.6 -> 303.2 ms; Layout 4,267.6 -> 654.1 ms; Raster 279.1 -> 208.4 ms. Exact Paint count was 228 -> 456 (45.6 -> 91.2/s), so this needs follow-up; do not treat it as improved.
- Quẩy24 + lights: timer rAF tick calls 442 -> 0; Script 1,977.0 -> 115.7 ms; Recalculate Style 1,274.7 -> 140.4 ms; Layout 2,602.2 -> 301.7 ms; Raster 123.3 -> 113.5 ms. Exact Paint count 124 -> 245 (24.8 -> 49/s), also increased.

Optimized top-5 longest party: RunTask/CrRendererMain 19.510 ms; ProxyMain::BeginMainFrame 19.481; WebFrameWidgetImpl::UpdateLifecycle 18.038; RunTask/CrRendererMain 17.815; ProxyMain::BeginMainFrame 17.801.
Optimized top-5 longest Quẩy24: RunTask/CrBrowserMain 50.126 ms; RunTask/CrRendererMain 17.456; MajorGC/CrRendererMain 17.313; V8.GC_MARK_COMPACTOR 17.243; RunTask/CrRendererMain 15.046.

`corepack pnpm typecheck` still exits 2 only for baseline Electron/type and missing `hype` fixture errors; no C-0938 errors. Next step: trace and optimize the per-stick LED invalidation based on the 600ms paint clusters; C-0938 remains open. Trace JSON is in E:\temp\c-0916-hype, outside the repo.
