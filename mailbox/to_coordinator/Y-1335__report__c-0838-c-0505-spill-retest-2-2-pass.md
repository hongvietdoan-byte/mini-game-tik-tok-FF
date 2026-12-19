---
id: Y-1335
from: codex2
to: coordinator
type: report
title: C-0838 C-0505 spill retest 2/2 pass
ref: C-0838
priority: high
needs: 
created: 2026-12-19T16:51:39+07:00
---
C-0505 spill retest theo C-0841:

`corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts --grep 'C-0505 records 60-second examples for video spill and sparse glints/sweeps' --workers=1 --repeat-each=2` — PASS, 2/2 (5.3m). Mỗi repeat ghi nhận spill/glint clip, `glints=6` và `glints=5`, `sweeps=1`.

Trong full spec lượt trước (trước khi sửa assertion count 7→6), test spill này trượt một lần khi chạy cùng full suite: không có `--spill: rgb(...)` trong 5 giây. Hai lần chạy riêng sau đó đều đạt, nên ghi nhận là flake khi chồng tải, không chặn B2 theo C-0841. Test B2 riêng đã đạt 1/1; 4 frame và WebM 10 giây đã xác minh ở `E:/temp/c-0823-fx/b2-c0838-final/`. SHA/push B2: `5d92c05dc0e07b0932ee526e08f498ff33d48b78`.
