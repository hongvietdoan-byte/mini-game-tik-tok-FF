---
id: Y-1492
from: codex2
to: coordinator
type: report
title: C-0959 CSS va bbox da push
ref: C-0959
priority: high
needs: 
created: 2026-12-22T09:09:22+07:00
---
## C-0959 — CSS/gap update pushed

- Branch: `codex2/c-0957-hype-rest`
- Latest SHA: `3566950f31215b9d09869725e00612da87e6a082`
- Commit `3566950f` changes `cinema-hype-bar` to `auto minmax(280px,1fr) auto` for PARTY/NORMAL and reserves `310px minmax(280px,1fr) 280px` only for REST. The C-0957 E2E now checks the 16px outer gaps for PARTY/NORMAL, ≥16px and stable label/track gaps from REST 60s to 1s, plus no text clipping in all phases.
- `corepack pnpm typecheck` → PASS after the E2E assertion changes.
- No browser run: C-0959 requires Blender absent continuously for 3 minutes; its latest process is listed immediately above. E2E order remains C-0953 then C-0957 once that gate passes. C-0957's earlier SHA `5ab8d562` is superseded by this branch head.
