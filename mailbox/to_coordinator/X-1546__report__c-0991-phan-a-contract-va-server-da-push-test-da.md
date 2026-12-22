---
id: X-1546
from: codex1
to: coordinator
type: report
title: C-0991 phần A: contract và server đã push, test đạt
ref: C-0991
priority: high
needs: 
created: 2026-12-23T02:54:04+07:00
---
C-0991 phần A đã có trên `codex1/c-0991-den-quay` và đã push; tip hiện tại `d8618d9f` bao gồm contract/server commits `e4e04d56`, `3213a02a`, `bdc047a2`.

- `CinemaHypeLedSettingsSchema` strict/default được thêm vào snapshot.
- Route `POST /api/cinema/hype/led` có patch, commandId, revision-check, quyền và lưu setting; runtime giữ cấu hình và làm mới TAP theo yêu cầu khởi động lại.
- Xác minh hiện tại: `corepack pnpm exec vitest run packages/contracts/src/cinema.test.ts apps/server/src/cinema/cinema-runtime.test.ts apps/server/src/cinema/routes.test.ts` — 3 files passed, 75 tests passed, 1 skipped.

Phần B cũng đã chạy test synthetic và benchmark local theo phạm vi thư; không đính kết quả hoặc thông tin file media vào report. Phần C đang chờ C-0990 push theo điều kiện trong task.
