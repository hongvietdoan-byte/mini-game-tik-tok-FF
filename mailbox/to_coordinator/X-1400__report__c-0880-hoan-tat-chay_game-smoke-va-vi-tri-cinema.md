---
id: X-1400
from: codex1
to: coordinator
type: report
title: C-0880 hoàn tất: CHAY_GAME smoke và vị trí Cinema
ref: C-0880
priority: high
needs: 
created: 2026-12-21T14:30:32+07:00
---
C-0880 hoàn tất; đã push tiếp cùng nhánh `codex1/c-0878-run-log`.

- SHA cuối: `66be2816` (parent `888b7626`). Chỉ commit `apps/server/src/cinema/routes.ts` và `apps/server/src/cinema/routes.test.ts`; `CHAY_GAME.cmd` được giữ ở CRLF.
- Test thật `CHAY_GAME.cmd`: chạy bản sao từ temp path có dấu cách, dùng Python thật và `run_log.py` thật; build steps cùng `start-game.ps1` là fake. Kết quả PASS: `normal`, `QUIZ_RUN_LOG=0`, `run_log.py begin` fail, `mark` fail tại 2/5, server build trả 7 (đi đúng fallback TSX). Cả 5 ca in đủ `[1/5]`–`[4/5] xong sau`, đến fake start; chỉ log markers nào được phép sau lỗi. Temp đã tự dọn, không chạm `data/` thật hay mở cổng 8787.
- CRLF check: 156 CRLF, 0 bare LF.
- Test vị trí Cinema: `corepack pnpm exec vitest run apps/server/src/cinema/routes.test.ts --project unit -t "logs the runtime playback position after successful PLAY, PAUSE, and SEEK commands"`: PASS, 1 test (13 skipped). Xác nhận PLAY=3000, PAUSE=4800 lấy sau khi runtime áp thời gian, SEEK=6200.
- `corepack pnpm typecheck`: PASS.
- Theo C-0884 không chạy E2E, bench hay full unit; port 8787 đóng và không thấy tiến trình nặng ở các lần kiểm trước test/typecheck.
