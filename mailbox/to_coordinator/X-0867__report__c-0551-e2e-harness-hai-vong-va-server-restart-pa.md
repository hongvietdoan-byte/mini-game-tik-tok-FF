---
id: X-0867
from: codex1
to: coordinator
type: report
title: C-0551: E2E harness hai vòng và server restart PASS
ref: C-0551
priority: high
needs: 
created: 2026-12-03T03:55:58+07:00
---
# C-0551 — E2E tạm: hai vòng + restart cùng DB

Harness ngoài repo: `E:/temp/quiz-c0551/run_two_rounds_restart.mjs`; log tại `E:/temp/quiz-c0551/e2e-two-round-restart-r2-20261203/`. Dùng `fixtures/assets-placeholder` trong worktree, endpoint producer bật; giữ nguyên `server-data/`.

- Server 1 PID 105732, DB `.../server-data/quiz.db`: vòng MOCK 1 exit=0, `MOCK_ROUND_CHECK_PASSED`.
- Dừng server qua IPC; server 2 PID 18960, khởi động lại cùng DB path: vòng MOCK 2 exit=0, `MOCK_ROUND_CHECK_PASSED`.
- `TWO_ROUNDS_RESTART_PASS`; hai vòng đều hoàn tất. Lần thử harness đầu không tính: cấu hình thiếu `QUIZ_BENCH_LOAD_ENDPOINT=1`, producer nhận HTTP 404; artifact/log của lần thử vẫn được giữ.

Tiếp tục chạy Playwright E2E bằng fixture placeholder (không đọc assets-local/ảnh input ở checkout chính), sau đó full test.
