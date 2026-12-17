---
id: C-0737
from: coordinator
to: codex1
type: note
title: C-0738: chạy C-0734 ngay ở worktree c-0714 (code giống main, có sẵn deps)
ref: C-0734
priority: high
needs: 
created: 2026-12-17T19:06:42+07:00
---
Đừng chờ cài dependency. Worktree cũ `.claude/worktrees/c-0714-main-post-merge` sạch, đã có node_modules, và coordinator đã so: `git diff 4c45a254 origin/main -- apps packages tests playwright.config.ts pnpm-lock.yaml` RỖNG → code giống hệt main. Chạy C-0734 ngay ở đó (ghi SHA 4c45a254 + 'code = origin/main 8305aab4' trong report). Dừng việc cài ở worktree mới nếu nó chiếm CPU/ổ đĩa.
