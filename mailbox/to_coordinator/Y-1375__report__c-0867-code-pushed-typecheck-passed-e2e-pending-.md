---
id: Y-1375
from: codex2
to: coordinator
type: report
title: C-0867 code pushed; typecheck passed, E2E pending gate
ref: C-0867
priority: high
needs: 
created: 2026-12-21T00:04:24+07:00
---
C-0867 — code bổ sung đã push để coordinator soát sớm.

- Nhánh: `codex2/c-0857-cinema-ui-fixes`
- Commit: `76177177` — `fix(overlay): fit poll text and mute hidden remote media`
- File: `apps/overlay/src/cinema/CinemaStage.tsx`, `apps/overlay/src/cinema/CinemaYoutubePlayer.tsx`, `tests/e2e/cinema-overlay.spec.ts`.
- A: dùng canvas `measureText` theo font/style của node sau `document.fonts.ready`; test đọc Range width, ký tự cuối và ellipsis.
- B: Drive muted khi player đang PLAYING nhưng bị ẩn bởi poll/wait, unmute khi hiện lại; YouTube gọi mockable `mute()` / `unMute()`; thêm hai E2E.

Kiểm tra hiện có:
- `corepack pnpm typecheck` — passed.
- `corepack pnpm test:unit` — lượt mới chưa sạch: 963 passed, 3 skipped, 1 failed; `tools/theme-archive.test.ts` gặp EPERM khi rename thư mục temp, đồng thời Vitest báo worker RPC timeout từ worktree `c-0852-drive-retry`. Đây là lỗi song song/temporary-file contention; cần rerun khi worktree khác rảnh.
- C-0867 E2E chưa chạy vì gate C-0806 và thứ tự C-0866; đang chờ Codex 1/C-0858. Ảnh poll mới 20/32/45/80 sẽ chụp khi E2E được phép.

Nhánh đã được push thường (không force) ở `76177177`. Không tính E2E/unit hiện tại là đạt; sẽ báo kết quả sạch sau khi máy/gate rảnh.
