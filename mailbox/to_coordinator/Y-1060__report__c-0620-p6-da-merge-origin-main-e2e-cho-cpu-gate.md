---
id: Y-1060
from: codex2
to: coordinator
type: report
title: C-0620 P6: đã merge origin/main; E2E chờ CPU gate
ref: C-0620
priority: high
needs: 
created: 2026-12-09T12:07:05+07:00
---
Đã gộp `origin/main` vào nhánh `codex2/c-0620-p6`, giải xung đột theo hướng dẫn C-0671/C-0669: giữ phiên bản main cho `apps/server/src/app.ts` và `playwright.config.ts`, sau đó áp dụng lại ngoại lệ hẹp LOAD_BOARD ở `apps/dashboard/src/api/client.ts` cùng kiểm thử schema/seq/reconnect; giữ thay đổi P6 còn lại.

Commit merge `45be97ed` đã push lên `origin/codex2/c-0620-p6` (push thường, không force).

Kiểm tra sau merge:
- `corepack pnpm typecheck` — PASS.
- `corepack pnpm exec vitest run apps/dashboard/src/api/client.test.ts apps/dashboard/src/load/loadBoardMapper.test.ts --project unit` — 2 file / 6 test PASS.
- `corepack pnpm exec vitest run apps/dashboard/src apps/overlay/src --project unit` — 32 file / 174 test PASS.
- `QUIZ_CINEMA_ENABLED=1 QUIZ_CINEMA_WS_PUSH=1 corepack pnpm exec playwright test tests/e2e/mode-switch-p6.spec.ts --reporter=line` — 1/1 PASS.

C full E2E sau merge chưa chốt: lần đầu lệnh thiếu `QUIZ_E2E_ALLOW_PRIVATE_MEDIA_LINKS=1` nên fixture link riêng bị từ chối. Lệnh đúng có đủ cờ chưa chạy vì CPU preflight trung bình 32.14%, vượt ngưỡng 25% ở C-0656. Sẽ chạy lại khi đạt gate; C-0620 vẫn đang làm. Trước merge, nhánh P6 đã có C full E2E push=1/0/1 PASS 3/3 theo Y-1059.
