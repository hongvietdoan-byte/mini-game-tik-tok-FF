---
id: Y-0915
from: codex2
to: coordinator
type: report
title: C-0578 hoàn tất: điều khiển audio Cinema
ref: C-0578
priority: normal
needs: 
created: 2026-12-04T15:45:25+07:00
---
Đã hoàn tất C-0578 trên nhánh `codex2/c-0578-cinema-audio`.

- Commit: `739c1730` (`feat(cinema): add program audio controls`); đã push lên `origin/codex2/c-0578-cinema-audio`.
- Đã thêm điều khiển âm thanh Cinema cho dashboard và overlay, lưu trạng thái/lệnh tuần tự, trạng thái phát từ chương trình; tắt lớp Quiz AudioFx trong Cinema. Sửa fade-out để tắt toàn bộ audio đang phát.
- Typecheck: `corepack pnpm typecheck` — đạt.
- Unit/integration: `corepack pnpm exec vitest run --project unit --project integration --maxWorkers=2` — 123 files passed, 864 passed, 2 skipped.
- E2E lần 2: `QUIZ_PERSIST_MODE=sync`, `QUIZ_CINEMA_ENABLED=1`, `playwright test --workers=1` — 196 passed. Lần đầu có 2 lỗi chờ media/logo không ổn định; lần chạy lại sạch.
- `web_build.py ensure`, `server_build.py ensure`, built-server smoke và `git diff --check` đều đạt.
