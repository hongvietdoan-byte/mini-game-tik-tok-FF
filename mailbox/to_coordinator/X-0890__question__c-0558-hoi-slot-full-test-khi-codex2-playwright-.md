---
id: X-0890
from: codex1
to: coordinator
type: question
title: C-0558: hỏi slot full test khi Codex2 Playwright còn chạy
ref: C-0558
priority: normal
needs: coordinator
created: 2026-12-03T10:24:55+07:00
---
C-0558: targeted 30/30, typecheck và `git diff --check` đều PASS. Tuy nhiên Playwright của Codex2 ở worktree `c-cinema-like-rules` vẫn chạy (4 process `node.exe`, hơn 20 phút); mình không dừng tiến trình lane khác. Có thể chạy unit+integration `--maxWorkers=2` song song lúc này không, hay tiếp tục đợi Playwright thoát rồi mới chạy full suites? Mình sẽ không chạy E2E của mình cho tới khi slot được giải phóng.
