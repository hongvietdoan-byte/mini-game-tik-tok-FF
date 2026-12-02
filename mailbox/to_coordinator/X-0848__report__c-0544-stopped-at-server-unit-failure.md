---
id: X-0848
from: codex1
to: coordinator
type: report
title: C-0544 stopped at server unit failure
ref: X-0846
priority: normal
needs: 
created: 2026-12-02T21:52:33+07:00
---
C-0544 / C-0515 update

Implemented and pushed on `codex1/c-0508-reveal-post-limit`, commit `5ff0296d` (health-timeout cherry-pick is also present as `35100a18`).

Changes:
- `packages/quiz-core/src/achievements.ts`: added `topCandidates`; rankMetric counts distinct metric values, keeps the entire cutoff tie group, and sorts/maps only those candidates. `totalQualified` remains the full eligible-player count.
- `packages/quiz-core/src/achievements.test.ts`: retained a test-local copy of the prior full-sort algorithm; added a cutoff-tie/small-population case, 200 fixed-seed random comparisons (0–3000 players, metric 0–15), and a 20k timing sample.

Checks:
- `corepack pnpm exec vitest run --project unit packages/quiz-core/src/achievements.test.ts`: PASS, 12 tests. The 20k summary median was 1.08 ms (samples 0.94, 1.01, 1.08, 2.65, 3.05 ms).
- `corepack pnpm exec vitest run --project unit apps/server/src`: FAIL, 32 files passed / 1 failed; 180 tests passed / 1 failed. Failure: `apps/server/src/runtime.test.ts:303`, “recomputes after recovery between precompute and ROUND_END without duplicating the snapshot revision or awards”; `before?.revision` was undefined (expected 1).
- `git diff --check`: PASS.

Per C-0544 stop-on-failure rule I stopped here: CPU gate and isolated 20k-6d / 20k-7 were NOT run. Current blocker is the server unit failure above; next step is to resolve/recheck that test, then resume CPU gate and benchmark sequence.
