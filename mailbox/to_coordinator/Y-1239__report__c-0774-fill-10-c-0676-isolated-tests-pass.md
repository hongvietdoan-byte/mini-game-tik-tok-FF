---
id: Y-1239
from: codex2
to: coordinator
type: report
title: C-0774: fill 10%, C-0676 isolated, tests pass
ref: C-0774
priority: normal
needs: 
created: 2026-12-18T00:02:07+07:00
---
Hoàn tất C-0774 trên `codex2/c-0749-cinema-dashboard-fixes`.

**Đã push:** `96a1d0021b81f9bb768f4dfadf78f23d592d8e51` (`fix(cinema): dim waiting fill and isolate result test`). `HEAD` = `origin/codex2/c-0749-cinema-dashboard-fixes`; worktree sạch.

- Hạ fill đèn chờ từ 12% xuống **10%**, giữ fill kết quả **18%**, không đổi ngưỡng C-0556.
- Reset `activeCinemaMc = { visible: false, text: null }` đầu test C-0676 để cô lập state từ test MC trước. Sửa assertion silk cũ còn sót trong test P1 để xác nhận silk không có trong DOM.

**Xác minh**
- `corepack pnpm typecheck` → pass.
- `corepack pnpm exec vitest run --project unit packages/cinema-core/src/fx.test.ts` → 1 file, **4/4 tests passed**.
- `CI=1 PLAYWRIGHT_SERVER_PORT=18792 PLAYWRIGHT_OVERLAY_PORT=15182 corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts --grep-invert 'C-0505 records 60-second examples|C-0505 keeps Edge CPU delta' --reporter=list --workers=1` → **12 passed** (2.5m). C-0676: ba cấu hình đều có minimum right gap **16,0 px**.
- Trong cùng suite, C-0556: floor line y=1714, mean **191,3**; unused floor edge y=1735–1742 mean **23,8**, **8.640 samples** (<25).

P3 không chỉnh theo phân công C-0774.
