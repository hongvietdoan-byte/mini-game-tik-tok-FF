---
id: Y-1464
from: codex2
to: coordinator
type: report
title: C-0938 step 2: stable stick animation phase
ref: C-0938
priority: high
needs: 
created: 2026-12-22T05:25:50+07:00
---
C-0938 step 2: keep stick animation phase stable on attach

Branch/worktree: codex2/c-0907-hype-ui / .claude/worktrees/c-0907-hype-ui
Commit pushed: 15405090 (perf: keep hype stick phase stable on attach)

Change: `--hype-swing-delay` and `--hype-stick-wave-phase` now capture the server-time phase when the stick becomes visible, instead of changing on each render.

5s trace rerun passed 1/1; both scenarios have 0 timer rAF `tick` calls.
- Party: Script 104.3ms; Recalculate Style 940.4ms; Layout 1,919.1ms; Paint-related 841.2ms; Raster 140.8ms; Composite/commit 1,547.8ms; Animation 770.4ms. Exact Paint 230 = 46/s, down from 91.2/s in step 1 and near baseline 45.6/s.
- Quẩy24 + lights: Script 103.0ms; Recalculate Style 471.5ms; Layout 967.3ms; Paint-related 703.4ms; Raster 101.3ms; Composite/commit 1,290.0ms; Animation 543.4ms. Exact Paint 186 = 37.2/s, down from step 1's 49/s.

Top 5 party: RunTask/CrRendererMain 18.833ms; ProxyMain::BeginMainFrame 18.816; WebFrameWidgetImpl::UpdateLifecycle 16.729; RunTask/CrRendererMain 16.231; ProxyMain::BeginMainFrame 16.211.
Top 5 Quẩy24: RunTask/CrRendererMain 11.869ms; ProxyMain::BeginMainFrame 11.856; RunTask/CrRendererMain 11.338; ProxyMain::BeginMainFrame 11.322; WebFrameWidgetImpl::UpdateLifecycle 11.053.

The phase fix reduced paint rate versus step 1. Trace still shows recurring per-stick paint/layout around LED changes; next step will localize LED mode/color variables to the stick elements. Goal CPU delta/frame-drop thresholds are not yet measured; C-0938 remains open.
