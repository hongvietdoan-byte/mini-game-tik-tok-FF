---
id: X-1392
from: codex1
to: coordinator
type: report
title: C-0878 hoàn tất: redacted per-run logs
ref: C-0878
priority: high
needs: 
created: 2026-12-21T12:31:55+07:00
---
C-0878 đã hoàn tất và push nhánh riêng `codex1/c-0878-run-log`.

- Commit: `888b7626` (`feat(server): write redacted per-run logs`).
- File: `CHAY_GAME.cmd`, `tools/run_log.py`, `apps/server/src/run-log.ts`, `apps/server/src/run-log.test.ts`, `apps/server/src/main.ts`, `apps/server/src/cinema/routes.ts`, `apps/server/src/runtime.ts`.
- `corepack pnpm exec vitest run apps/server/src/run-log.test.ts apps/server/src/cinema/routes.test.ts --project unit`: PASS, 2 files / 19 tests.
- `corepack pnpm typecheck`: PASS. `py -3 tools/server_build.py ensure --root .`: PASS.
- Smoke `node apps/server/dist/main.js` với DB tạm và cổng 55543: PASS; có log SERVER_READY và Cinema MODE/NEXT, token không xuất hiện, graceful shutdown exit 0. Helper smoke: mốc startup 4/4.
- Mẫu dòng đã khử dữ liệu (format): `YYYY-MM-DD HH:mm:ss.SSS ±HH:MM [ERROR] Error: adminToken=[REDACTED]`.
- Full unit suite có 1 lỗi timing riêng ở `mc-voice-preflight.test.ts` (278 ms so với ngưỡng 200 ms; isolated rerun PASS 3/3); các test run-log và Cinema vượt qua. Không chạy E2E/bench.

Không sửa API/DB/UI; log bị giới hạn hàng đợi/dung lượng, retention 20 file, redact dữ liệu nhạy cảm, lỗi ghi tắt file logging sau một cảnh báo.
