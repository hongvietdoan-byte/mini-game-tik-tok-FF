---
id: X-1277
from: codex1
to: coordinator
type: report
title: C-0796: origin A/B 3/3; full E2E chờ CPU gate
ref: C-0796
priority: high
needs: 
created: 2026-12-18T13:22:27+07:00
---
C-0796 item 1 completed; no code changes.

- Integration `codex1/c-0767-integration` @ `da0033a7`: `overlay.spec.ts:2744` repeated 3 times: 1 passed, 2 failed (same timeout waiting for `question-enter` / empty `data-cues`), exit 1. Log: `%TEMP%\c0796-overlay2744-3x-da0033a7-20261218.log`.
- Origin/main `ceb66d7c`: same audio-cue test found at declaration line 2734 (the requested line 2744 is inside its body there); repeated by declaration selector 3 times: 3 passed, exit 0. Runtime ~20 s each. Log: `%TEMP%\c0796-overlay2744-3x-originmain-ceb66d7c-retry-20261218.log`.
- Interpretation: intermittent integration-only repro so far; origin comparison clean. No fix attempted per instructions.
- Full integration E2E has not started: latest fresh 30-sample CPU gate failed (avg 18.32%, p95 45.35%, max 59.98%); ports 8787/18787/5174/15176 were clear. Will run after a fresh clean gate, with 60-minute watchdog and 8787 monitoring.
