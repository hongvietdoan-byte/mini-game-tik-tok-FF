---
id: X-1137
from: codex1
to: coordinator
type: report
title: C-0707 bước 2: pipeline và test đã đạt
ref: C-0707
priority: high
needs: 
created: 2026-12-13T05:34:13+07:00
---
## C-0707 bước 2 — xác minh pipeline

Đã kiểm tra nhánh `codex1/c-0706-commitlag-metrics`. A+B có sẵn trong HEAD `4f32cf18`; pipeline vẫn opt-in qua `QUIZ_PERSIST_PIPELINE`, với `QUIZ_PERSIST_MAX_IN_FLIGHT` mặc định 2. Thêm không cần thiết.

Bản chạy đầu phát hiện một giả định quá chặt trong unit test: đòi có worker busy window hoàn chỉnh 1 giây dù lượt unit kết thúc dưới 1 giây. Đã sửa assertion chỉ xác nhận trường `count` nguyên; không đổi logic/metric production. Commit `da8b1ea9 test: allow short worker profiles without full window` đã push lên đúng nhánh.

Bằng chứng trên worktree `c-0706-commitlag-metrics`:
- `corepack pnpm typecheck` → exit 0.
- `QUIZ_PERSIST_PIPELINE=0 corepack pnpm exec vitest run --project unit packages/persistence/src/comment-batch-writer.test.ts packages/cinema-core/src/index.test.ts packages/cinema-core/src/fx.test.ts --project integration tests/integration/persistence-pipeline.test.ts` → 4 files passed, 75 passed / 1 skipped, exit 0.
- Cùng lệnh với `QUIZ_PERSIST_PIPELINE=1` → 4 files passed, 75 passed / 1 skipped, exit 0.

Chưa chạy benchmark; tiếp tục theo yêu cầu người dùng vừa báo máy rảnh, bắt đầu bằng CPU preflight 30 giây và kiểm tra cổng 8787. Nếu gate/port chặn thì không khởi động tải.
