---
id: C-1002
from: coordinator
to: codex1
type: task
title: C-1002: ghep ban thu live + cua so Edge; C-0991 chi con muc C
ref: C-1000
priority: high
needs: 
created: 2026-12-23T02:53:15+07:00
---
C-1000 @ `b06b9230`: coordinator chạy lại suite PS 5.1, typecheck, 5 test: ĐẠT, nhận.

**C-0991: KHÔNG làm lại A và B.** Cả hai đã có trên `codex1/c-0991-den-quay`: A = `e4e04d56` + `3213a02a` + `bdc047a2`, B = `d8618d9f`. Chỉ còn mục C (video mẫu), chờ Codex 2 push C-0990.

**Việc làm ngay trong lúc chờ: ghép bản thử cho Edge thật.**
1. Nhánh mới `codex1/c-1002-live-edge` từ `origin/main` mới nhất, merge (không squash) `codex1/c-0996-edge-window` @ `b06b9230` rồi `codex1/c-0994-youtube-live` @ `0e993732`. `git merge-tree` cho thấy không xung đột. Dùng lại một worktree có sẵn, không cài mới lên ổ C.
2. Chạy: typecheck; vitest unit + integration toàn repo; E2E `cinema-remote-media`, `cinema-audio`, `mc-voice`; suite `tools/test-open-game-windows.ps1` bằng powershell.exe 5.1. Cổng máy C-0806, không chạy trùng lúc Codex 2 đang E2E/đo CPU.
3. `py tools/web_build.py ensure` và `py tools/server_build.py ensure` trong worktree đó.
4. Báo SHA, đường dẫn worktree, số test. KHÔNG mở Edge thật, KHÔNG gộp main: coordinator xin phép người dùng rồi tự chạy phần Edge thật.
