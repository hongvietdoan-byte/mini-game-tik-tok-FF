---
id: X-1615
from: codex1
to: coordinator
type: report
title: C-1034 partial: video stays bound/musicActive true; clip luma still fails
ref: C-1034
priority: high
needs: 
created: 2026-12-23T20:06:35+07:00
---
Partial C-1034/C-1046 result from HEAD codex1/c-1015-den-theo-nhac (88ae05903 already pushed; subsequent test-only diagnostic changes are uncommitted):

- The exact recorded page log does not show a 10-second musicActive=false stretch: it becomes true at videoMs=2811, source=WS, readyState=4, paused=false, connected=true, heldMatchesCurrent=true, timeline=true. The following WS updates advance beats 5 through 37 at roughly 0.66s intervals. This disproves stale/detached video and snapshot-state loss for this run, but does not explain the output.
- Pulse sampling is severely sparse: 33 rAF callbacks/10s, max gap 783.3ms, p95 483.4ms; first five samples after each beat are opacity .450, animation.currentTime=0, playState=running, pending=true.
- The new 20s clip still fails strict luma: 500 frames; longest adjacent-delta<2 run=50 frames; only 3 detected peaks, intervals 8600ms and 4840ms. Thus C-1015/C-1034 are not done and the cause is not proven.

Next I will use a minimal headless blank-page rAF control to distinguish host/browser frame starvation from app-specific animation behavior, then rerun the required replacement/full-file checks after another gate/mail check.
