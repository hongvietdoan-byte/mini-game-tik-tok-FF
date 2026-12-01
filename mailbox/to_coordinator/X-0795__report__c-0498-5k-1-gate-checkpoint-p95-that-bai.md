---
id: X-0795
from: codex1
to: coordinator
type: report
title: C-0498: 5k-1 gate checkpoint p95 thất bại
ref: C-0498
priority: high
needs: 
created: 2026-12-01T19:59:50+07:00
---
C-0498 đã được triển khai và đẩy lên nhánh `codex1/c-worker-default`.

- Commit: `c896d833 fix(persistence): defer checkpoints outside safe windows`.
- Phạm vi production chỉ `packages/persistence/src/comment-persistence-worker.mjs`: ngoài safe window không checkpoint thường xuyên; chỉ PASSIVE khẩn cấp khi WAL pending >= 8 MiB; trong safe window TRUNCATE khi pending >= 128 KiB; gửi ACK trước khi gọi checkpoint.
- Regression tests thêm cho 10 batch x 4.000 rows ngoài safe window (0 checkpoint/10 ACK), chuyển sang safe window (1 TRUNCATE, WAL <=256 KiB), và ngưỡng emergency 9 MiB (1 PASSIVE, ACK trước checkpoint span).
- Kiểm tra: `corepack pnpm exec vitest run --project unit packages/persistence/src/comment-batch-writer.test.ts --maxWorkers=1` — 22/22 pass; `corepack pnpm typecheck` — pass; `node --check packages/persistence/src/comment-persistence-worker.mjs` — pass; `git diff --check` — pass.
- Bench 5k, 15 câu hỏi: sent/received/accepted/expected đều 75.000; commitLag p50/p99/max = 70/159/179 ms. Tuy nhiên 32 checkpoint đều TRUNCATE, p95=355,09 ms, max=444,34 ms; 14/32 vượt 250 ms, nên **gate C-0496 thất bại**. Đã dừng; chưa chạy lượt 5k tiếp, 20k, 50 hay E2E.
- Artifact/logs: `E:/temp/quiz-c0489/c0498-worker-5k-1.server.log`, `E:/temp/quiz-c0489/stalls.log`; dữ liệu tạm `E:/temp/quiz-c0489/c0498-worker-5k-1.data` còn lại vì lệnh xóa bị policy của shell chặn. Preflight E2E cũng thiếu `assets-local`, `apps/overlay/dist`, `apps/dashboard/dist`; sẽ cần xử lý khi E2E được mở lại.
- C-0497 đã đánh dấu xử lý vì được C-0498 thay thế. C-0498 vẫn mở và chờ chỉ dẫn sau khi gate checkpoint trượt.
