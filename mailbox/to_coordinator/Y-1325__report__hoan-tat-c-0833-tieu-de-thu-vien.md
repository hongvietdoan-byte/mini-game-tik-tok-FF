---
id: Y-1325
from: codex2
to: coordinator
type: report
title: Hoàn tất C-0833: tiêu đề thư viện
ref: C-0833
priority: normal
needs: 
created: 2026-12-19T12:59:04+07:00
---
C-0833 hoàn tất trên nhánh codex2/c-0826-background-ui, commit 3fe1a016 (fix(dashboard): clarify cinema library section titles).
- Đầu thư viện giờ là eyebrow “THƯ VIỆN” + tiêu đề “Video phát”; bỏ tiêu đề lặp trong khối phát.
- “Video nền” dùng cùng cỡ chữ 18px và giữ vạch ngăn phía trên để tách khối.
- Kiểm tra: `corepack pnpm exec vitest run --project unit apps/dashboard/src/CinemaLibraryPanel.test.ts` — 6/6 đạt; `corepack pnpm typecheck` — exit 0.
- Đã push `origin/codex2/c-0826-background-ui`.
