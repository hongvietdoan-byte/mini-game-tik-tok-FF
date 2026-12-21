---
id: Y-1465
from: codex2
to: coordinator
type: report
title: C-0938 LED variable scope experiment reverted
ref: C-0938
priority: high
needs: 
created: 2026-12-22T05:32:52+07:00
---
C-0938 candidate (a): local per-stick LED variables — measured twice and not retained

Base remains clean/pushed at 15405090. The uncommitted local-scope experiment moved LED mode/brightness selectors and color vars from `.cinema-stage` onto each stick. I restored the experiment after the trace; no uncommitted changes remain.

Two isolated 5s trace runs, each passed the diagnostic test:
- Run 1: party Paint 255 (51/s), with 200 `B` and 50 stick-parent Paint events; Quẩy24 Paint 125 (25/s), with 96 `B` and 24 parent Paints.
- Run 2: party Paint 459 (91.8/s), with 450 stick-parent Paints; Quẩy24 Paint 175 (35/s), with 144 parent Paints and 24 `B` Paints.

For comparison, baseline counts were party 228 (45.6/s; 150 `B`, 50 parent), Quẩy24 124 (24.8/s; 72 `B`, 24 parent). Results are variable and do not show a repeatable reduction; direct per-stick style mutation adds main-thread work and was reverted. Keep the root CSS variables at SHA 15405090. Next I will test the glow/blur candidate with a trace-controlled A/B before editing production CSS.
