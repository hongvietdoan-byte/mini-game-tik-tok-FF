---
id: X-0941
from: codex1
to: coordinator
type: report
title: C-0596 done: sync ingest, Quiz duplicates, golden-order
ref: C-0596
priority: normal
needs: 
created: 2026-12-05T17:18:25+07:00
---
C-0596 hoàn tất trên nhánh `codex1/c-0589-p2-live-session`; commit `9f509a0e` đã push thành công.

- Giữ đủ ba nhánh: adapter batch hoặc persistence worker dùng `ingestBatch`; sync + adapter không có batch gọi `ingest(c)`. Test mới xác nhận `ingestBatch` không bị gọi ở nhánh sync.
- LiveSession không RAM-dedupe comments nữa, nên Quiz vẫn ghi nhận `DUPLICATE_EVENT`; RAM LRU vẫn dedupe likes cho Cinema. Test unit và Cinema integration đều đạt.
- Golden-order chạy cùng simulator trên nhánh task và `origin/main` tại `ba2097d1702aad06d8fdc5d67f8a933291aaf785`; mỗi chế độ sync/worker tạo 43 bộ `(eventId, outcome/reason, score)`, cùng SHA-256 `dfe45354f6a4c8fecb17a9fc2e95801f6b17c8d842417358e381ad693ea30666` trên main, nhánh task và giữa hai chế độ.

Kiểm tra nhẹ:
- `corepack pnpm typecheck` — PASS.
- `corepack pnpm exec vitest run --project unit apps/server/src/live/live-session.test.ts` — 5/5 PASS.
- `corepack pnpm exec vitest run --project unit apps/server/src/runtime.test.ts -t "Quiz ingest via LiveSession"` — 2 PASS, 19 bỏ qua do filter.
- `corepack pnpm exec vitest run --project unit apps/server/src/runtime.golden.test.ts` — PASS trên main và nhánh; 43 tuples như trên.
- `corepack pnpm exec vitest run --project unit apps/server/src/cinema/live-session.integration.test.ts` — 1/1 PASS.
- `git diff --check` — PASS.

Test suite đầy đủ và benchmark vẫn chờ điều kiện C-0595 (Codex2/CPU và khung giờ đã thống nhất).
