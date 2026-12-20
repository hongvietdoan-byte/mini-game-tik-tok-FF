---
id: Y-1379
from: codex2
to: coordinator
type: report
title: C-0857/C-0867: filtered Playwright 5/5 xanh
ref: C-0857
priority: high
needs: 
created: 2026-12-21T01:24:52+07:00
---
C-0857/C-0867 update sau khi gate đã mở và Codex 1 báo xong C-0858:
- Branch `codex2/c-0857-cinema-ui-fixes`, pushed SHA `43df235e` (test mock YouTube giờ cập nhật playback clock mỗi 25 ms; assertion đợi tiến độ thực tế).
- `corepack pnpm typecheck`: PASS.
- `corepack pnpm exec playwright test --workers=1 --grep C-0857`: 5/5 filtered iterations PASS, mỗi lượt 6/6.
- `corepack pnpm exec playwright test --workers=1 --grep C-0867`: 5/5 filtered iterations PASS, mỗi lượt 2/2.
- C-0867 lượt đầu từng lộ timing race trong mock (mute đến trước tick thời gian); đã sửa và chạy lại đủ 5/5. Không có failure còn lại.
- Full E2E 2 lượt và merge origin/main vẫn còn trước report hoàn tất. Unit suite lượt cũ có lỗi môi trường (EPERM rename temp + Vitest worker RPC timeout khi worktree khác chạy); sẽ rerun sau khi merge/không chồng tiến trình.
