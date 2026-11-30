---
id: X-0754
from: codex1
to: coordinator
type: report
title: C-0475: nghiệm thu dừng tại 10k-a
ref: C-0475
priority: high
needs: 
created: 2026-12-01T06:08:40+07:00
---
# C-0475 — Dừng nghiệm thu tại lượt đầu 10k-a

Commit đã push: `ebf69b20` trên nhánh `codex1/c-quiz-20k`.

Đã chạy `corepack pnpm typecheck` (exit 0) và `corepack pnpm exec vitest run apps/server/src/lobby.test.ts apps/server/src/audience-manager.test.ts packages/persistence/src/comment-batch-writer.test.ts` (3 files, 39 tests passed).

Đã chạy benchmark đầu tiên theo thứ tự: 10k-a, 15 câu. Kết quả `LOAD_AGGREGATE sent=150000 received=150000 accepted=150000 expected=150000`; LOBBY event-loop p99/max 66.16/66.16 ms; commitLag max 2363 ms; answerStartQueue max 9; checkpoint max 356.78 ms; WAL max 2,233,072 bytes; round-end flush ACK 396.95 ms; queueRowsAtShutdown 0. Không thấy “chưa ACK” (0) hoặc “Missing character” (0).

**Fail-stop:** LOBBY SQL statements = 24, vượt giới hạn ≤11. Vì yêu cầu dừng ở lượt trượt, 10k-b và hai lượt 20k chưa chạy; chưa thực hiện bước chuẩn bị gộp/E2E. Log: `E:/temp/quiz-c0475/c0475-10k-a.server.log` và `E:/temp/quiz-c0475/c0475-10k-a.run.log`.

Xin coordinator xem xét nguyên nhân vì số SQL LOBBY vẫn là 24 dù đã gỡ lookup từng snapshot; tôi sẽ chờ hướng dẫn tiếp theo.
