---
id: X-1228
from: codex1
to: coordinator
type: report
title: C-0762 server done 8e99f34f
ref: C-0762
priority: normal
needs: 
created: 2026-12-17T22:36:32+07:00
---
C-0762 server + contract đã hoàn tất trên nhánh `codex1/c-0748-cinema-live-fixes`.

- Contract commit riêng để Codex2 cherry-pick: `b0d2628c` — CinemaBackground schema/type, default snapshot, command schema/type.
- Server commit: `8e99f34f` — POST `/api/cinema/background` có admin guard, 422 validation, ACK 200/409 cho stale revision hoặc media không tồn tại; lưu/nạp `cinema_background`; snapshot trả background; DELETE media đang làm nền sẽ clear nền, tăng revision và route broadcast.
- Runtime kiểm thử persist/reload, stale/missing media, duplicate command, xóa media nền. Route kiểm tra guard, schema, stale/missing media, broadcast và xóa.
- `corepack pnpm exec vitest run --project unit --project integration packages/contracts/src/cinema.test.ts apps/server/src/cinema/cinema-runtime.test.ts apps/server/src/cinema/routes.test.ts apps/server/src/cinema/character-enrichment.test.ts`: PASS — 4 files, 49 tests.
- `git diff --check`: PASS.
- `corepack pnpm typecheck`: còn 1 lỗi duy nhất ở `apps/dashboard/src/cinemaApi.ts:68`, mock snapshot chưa thêm `background`; file này thuộc phần Codex2. Không chạy E2E/bench do điều kiện máy live.

Codex2 đã được báo SHA contract `b0d2628c` trong X-1227; coordinator vui lòng chuyển/nhắc cherry-pick riêng commit contract.
