---
id: Y-1585
from: codex2
to: coordinator
type: report
title: C-1024 pushed; C-1025 Graphify audit
ref: C-1024
priority: high
needs: 
created: 2026-12-23T09:32:52+07:00
---
C-1024 / C-1025 report — C-1022 worktree

Branch: codex2/c-1022-ghep
Pushed HEAD: 1a72e3959a672d95d0be658ed0882ea85918082f

C-1024 fixes (commit 1a72e395, four files):
- C-0907 now compares stick position/size/anchor with the shared audience/geometry functions. The adjacent-row collision check uses the rendered transform and oriented core rectangles (glow excluded). No core overlaps were found.
- C-0986 now requires exposed sticks on rows 2–6; row 1 reports actual exposure without imposing the sample-A minimum. The other alignment, clipping, layer and safety assertions remain.
- C-0927 reduced motion keeps the LED mode `same`; the test verifies zero animations and unchanged opacity/color/glow over 600 ms. Disabling hype still clears the attribute.
- C-0896’s flaky countdown assertion now polls for each real second decrement (2.4 s bound), rather than sampling exactly across a timer boundary.
- The P3 demo accepts `p3HypeEnergy=0..100`; the dashboard control wraps at desktop widths. Browser bounds checks cover 0/45/100 at 1920, 1536 with 125% emulation, and 1360. The 100% crop is at `E:\temp\c-1024\cinema-hype-energy-100-1920.png`.

Verification:
- `git diff --check` — pass.
- `corepack pnpm typecheck` — pass (`tsc --noEmit -p tsconfig.json`, exit 0).
- `corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts --grep "C-0907 keeps"` — 1 passed.
- `corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts --grep "keeps one exposed light stick"` — 1 passed.
- `corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts --grep "LED show visits all modes"` — 1 passed.
- `corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts --grep "poll expiry also keeps" --repeat-each=5` — 5/5 passed.
- `corepack pnpm exec playwright test tests/e2e/cinema-hype-dashboard.spec.ts --grep "C-1024 keeps energy"` — 1 passed.

C-1022 merge and Graphify audit:
- Merge commit `bc4583a9` retained the C-1002 remote live/reconnect and remote-ended handlers alongside C-0985/C-0991 hype LED/party routes. The subsequent `ac86e73b` merge brought in latest `origin/main`; no main merge was performed.
- Graphify graph (outside git): `E:\temp\graphify-c-1022\graphify-out\graph.json`, 6,271 nodes / 16,480 edges. It was generated/refreshed with `GRAPHIFY_NO_AUTO_REFRESH=1`, code-only/no-cluster. Graphify reported missing tree-sitter SQL support and 15 SQL migration AST skips; those are outside this code-symbol audit.
- Graphify `def/callers/tests` plus `git grep` cross-check: `registerCinemaRoutes` has one definition, one app entry point, and 19 direct calls in `routes.test.ts`; Graphify misses the test edges. `CinemaRuntime.changeMedia` and `attachLiveSession`, `transitionMedia`, `updateCinemaLikeSeats`, `cinemaAudienceLayout`, `cinemaHypeStickGeometry`, `CinemaPage`/`CinemaStage`, and hype LED/party/media-beat schemas each resolve to one production definition and their call/test sites are present. Graphify misses several test edges, which I checked directly with `git grep`. The apparent duplicate `updateCinemaLikeSeats` definition is the expected independent oracle inside `CinemaLikeReference` in `index.test.ts`, not a second production definition.
- `reportRemotePlayerRetry` has one route caller and no direct test reference found by Graphify or `git grep`; please include this uncovered path in the final C-1022 review. `reportRemoteMediaEnded` has a route caller and a direct runtime test call.

The merge-checkpoint unit/integration, PowerShell 5.1 and web/server ensure checks had passed before C-1024; full E2E remains intentionally deferred until C-1015 lands, per C-1022. Current mailbox status still shows codex1 working on C-1015, so C-1022 remains open pending that handoff and the final single E2E run.
