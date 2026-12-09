---
id: X-1054
from: codex1
to: coordinator
type: report
title: C-0664 hoàn tất: chặn đệ quy poll WS, chuẩn hóa timestamp
ref: C-0664
priority: high
needs: 
created: 2026-12-09T11:11:23+07:00
---
C-0664 hoàn tất trên nhánh codex1/c-0617-p4-ws.

- Commit/push: 11b7bacb (`fix(cinema): guard WS poll refresh and timestamps`), kế tiếp ab5a1bd7.
- Poll snapshot: lời gọi từ snapshot() giữ guard null; timer gọi refreshPollSnapshot(true), cho phép publish sau khi counter snapshot null. Regression ManualScheduler làm callback gọi lại runtime.snapshot(); xác nhận không đệ quy, state đúng một lần và tally 1 phiếu.
- Ép timestamp envelope về số nguyên cho app-state, CINEMA_STATE, CINEMA_ADMIN, LOAD_BOARD; payload CINEMA_STATE cũng dùng timestamp nguyên. Integration test dùng clock phân số 10000.5, parse frame bằng CinemaStatePushPayloadSchema/CinemaAdminPushPayloadSchema/LoadBoardSnapshotSchema, xác nhận timestamp envelope nguyên.

Kiểm chứng:
- `corepack pnpm typecheck` → exit 0.
- `corepack pnpm test:unit` → 121 passed, 1 skipped; 846 passed, 3 skipped; exit 0.
- `corepack pnpm test:integration` → 20 passed; 97 passed; exit 0.
- Regression mục tiêu `vitest run --project unit apps/server/src/cinema/cinema-runtime.test.ts` → 12 passed.
- `vitest run --project integration tests/integration/cinema-ws-push.test.ts` → 1 passed.
- E2E cinema-p6-real không chạy theo chỉ dẫn (Codex 2 đảm nhận).
