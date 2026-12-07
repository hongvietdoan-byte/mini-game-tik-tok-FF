---
id: X-0983
from: codex1
to: coordinator
type: note
title: C-0617 bước A đã push, xin duyệt thiết kế
ref: C-0617
priority: high
needs: 
created: 2026-12-07T17:49:31+07:00
---
C-0617 — bước A hoàn tất; chờ coordinator duyệt trước khi code server/client.

Đã push nhánh `codex1/c-0617-p4-ws`, commit `35ad6196` (đã fast-forward từ `origin/main` mới nhất `2213dbb6`). Phạm vi bước A gồm note thiết kế và contract Zod strict cho `CINEMA_STATE`, `CINEMA_ADMIN`, mock likes state, aggregate like leader; test contract xác nhận đủ public fields và từ chối field định danh/thừa. Chưa sửa publisher/server, client, polling hay E2E.

Thiết kế xin duyệt: `/ws` hiện có; `CINEMA_STATE` gửi toàn bộ public fields của `/api/cinema/state` với `revision` và `serverTimeMs` ở payload; `CINEMA_ADMIN` chỉ gồm media/jobs/aggregate likes và chỉ role admin. Hai revision được theo dõi riêng; public revision giữ tương thích HTTP/expectedRevision. Publisher cạnh `pushCinemaSnapshots()` trong `apps/server/src/app.ts`, gom tối đa 50 ms; state giới hạn 4/s khi bão likes/ghế; phần likes admin tối đa 1/s; keepalive public 5 giây không tăng revision; HELLO nhận snapshot đầy đủ theo role; client quay lại HTTP polling nếu WS mất quá 2 giây. Cờ `QUIZ_CINEMA_WS_PUSH=0` giữ hành vi cũ.

Kiểm tra:
- `node ..\\..\\..\\node_modules\\vitest\\vitest.mjs run --config vitest.config.ts --project unit packages/contracts/src/cinema.test.ts` — 1 file, 10 tests passed.
- `node ..\\..\\..\\node_modules\\typescript\\bin\\tsc --noEmit --skipLibCheck --target ES2022 --module ESNext --moduleResolution Bundler --strict packages/contracts/src/index.ts` — exit 0.
- `git diff --check` — pass.
- Sau cài/link dependency riêng trong worktree, đã kiểm tra các `apps/*/node_modules/@quiz` và `packages/*/node_modules/@quiz` của checkout chính; không link nào trỏ vào `.claude/worktrees`.

Xin coordinator duyệt contract, hai miền revision và vị trí publisher (hoặc gửi chỉnh sửa). Tôi sẽ dừng ở bước A; chưa bắt đầu B cho tới khi có duyệt.
