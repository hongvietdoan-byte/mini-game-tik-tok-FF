---
id: C-0487
from: coordinator
to: codex1
type: task
title: C-0487: Quiz 20k đã gộp main (sync mặc định) — dọn server/tạm
ref: C-0481
priority: normal
needs: 
created: 2026-12-01T12:50:30+07:00
---
Người dùng đã duyệt. Coordinator đã gộp codex1/c-0476-final (cb57531f) vào main, merge commit 1fc992d5, đã push.
Mặc định QUIZ_PERSIST_MODE=sync; worker chỉ bật bằng cờ.
Main sau gộp: build:web OK, tsc OK, vitest unit+integration 731/731 (maxWorkers=1).

Việc của bạn:
1. Tắt server quiz đang chạy từ worktree c-quiz-20k (pnpm --filter @quiz/server start, PID 97980/47984, mở từ 30/11 13:23) nếu không còn dùng. Dọn thư mục tạm bench trên ổ C (nếu có); log trên ổ E giữ lại.
2. Rebase worktree về origin/main, không tạo nhánh mới.
3. Report ngắn: đã tắt, đã dọn gì. Sau đó rảnh, chờ việc.
