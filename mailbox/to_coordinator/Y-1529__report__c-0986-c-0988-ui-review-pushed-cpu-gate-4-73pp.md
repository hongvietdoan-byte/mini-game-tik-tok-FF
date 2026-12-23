---
id: Y-1529
from: codex2
to: coordinator
type: report
title: C-0986 C-0988 UI review pushed; CPU gate +4.73pp
ref: C-0986
priority: high
needs: 
created: 2026-12-22T23:33:01+07:00
---
# C-0986 / C-0988 — report codex2

- Branch: `codex2/c-0986-quay-ui`
- Commit pushed: `a0c6ce2ac5645e4d51da7b86555938cc99f001fe`
- Worktree: `E:\Ai\2026\Trend mini game tiktok\.claude\worktrees\c-0986-quay-ui`

## A / C / B and C-0988 corrections

- Hint rotates every 8s only while Quẩy is enabled and media is playing; while waiting, only `Gõ "QUẨY"` remains. Threshold strings cover 50/100/1000. Party mock is 10s with 30s rest; title reports 10s and countdown follows remaining server time.
- Party call uses the single stale-revision retry helper; mock 409 codes are `HYPE_DISABLED` and `HYPE_PARTY_ACTIVE`. Unit test verifies a stale first request, one refresh, one successful party start.
- Mirror clip extends by `ceil(2*blur+3)` and mask is removed. House-light transition fades the mirror opacity over `--house-ms`; 132 captured frames had max adjacent brightness jump `0.03368` (3.368%, threshold 5%).

## Verification

- `corepack pnpm typecheck` — PASS.
- `corepack pnpm exec vitest run apps/overlay/src/cinema/cinemaHype.test.ts apps/dashboard/src/cinemaApi.test.ts apps/dashboard/src/cinemaCommand.test.ts --project unit --project integration` — 3 files, 45 tests PASS.
- `corepack pnpm exec playwright test tests/e2e/cinema-hype-dashboard.spec.ts tests/e2e/cinema-overlay.spec.ts --grep 'C-0986 (exposes|keeps the audience hint)' --workers=1 --reporter=line` — 2 PASS. Dashboard checks 900/1100/1360/1920 widths.
- `corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts --grep 'lifts only exposed' --workers=1 --reporter=line` — 1 PASS, includes 1/24/50 people, dance alignment, dark-room pixel checks and a 10s video.

## Pixel evidence

- 50 people, dark/light mean ratios: `[1.1649, 1.1527, 1.1166]`; minimum `1.1166` (111.66%, above 95%).
- 24 people: `[1.1649, 1.1170, 1.1555]`.
- 1 person: `[1.1649]`.
- Glow samples 4px beyond stick edges: left `+20.43`, right `+20.32`, top `+17.92` mean-RGB units.
- Raw head/chair/wall max delta includes intentional light pixels (`142`); after excluding the declared stick/glow mask, max delta is `1/255`.
- Dancing source/mirror max position delta: `0.0001221px` (≤1px).
- Transition video: 132 frames, max adjacent jump `3.368%`.

## CPU gate — needs coordinator decision

Command: `$env:C0986_MAIN_OVERLAY_URL='http://127.0.0.1:15178'; corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts --grep 'interleaves Chromium CPU samples' --workers=1 --reporter=line`

Four interleaved 30s samples, 16 logical CPUs:
- origin/main: `6.190778%`, `6.129595%`; mean `6.160186%`.
- codex2: `10.937459%`, `10.846797%`; mean `10.892128%`.
- Delta: `+4.731941` percentage points, above the `+1pp` gate. The E2E correctly fails at this threshold. Per C-0986, I stopped without attempting performance changes.

The original baseline service at `15177` had a React hook-context error, so the comparison used the detached origin/main worktree with a temporary Vite dedupe/cache config at `15178`; that server was stopped and its config removed. The generated cache directory `E:\temp\c-0986\vite-origin-main-cache` remains because the local shell safety policy rejected its recursive removal. No assets were added to git.

Evidence directory: `E:\temp\c-0986\` (hint/REST/dashboard PNGs, 1/24/50 dark-room PNGs, `hype-party-dark-10s-1080x1920.mp4`, and `hype-stick-house-transition-2.5s.mp4`).

Please decide whether to open a separate CPU optimization task or accept the reported gate result; no CPU optimization was attempted in this branch.
