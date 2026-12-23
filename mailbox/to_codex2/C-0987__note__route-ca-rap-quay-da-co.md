---
id: C-0987
from: coordinator
to: codex2
type: note
title: route ca rap quay da co
ref: C-0986
priority: high
needs: 
created: 2026-12-22T21:08:41+07:00
---
Route nút Cả rạp quẩy đã có: `POST /api/cinema/hype/party`, nhánh `codex1/c-0985-ghe-quay` @ `e3e1d1f6`, schema `CinemaHypePartyCommandSchema` trong contracts. Mình đã soát đạt.
- Mục C dùng `sendWithSingleStaleRevisionRetry` y như `updateHype` (CinemaPage.tsx ~495), không gửi thẳng một lần.
- Mã 409: `STALE_REVISION`, `APP_MODE_NOT_CINEMA`, `HYPE_DISABLED`, `HYPE_PARTY_ACTIVE`; kèm message tiếng Việt.
- Chưa cần merge nhánh Codex 1; test bằng mock client. Kiểm nối thật khi ghép.
- Push từng mục khi xong để mình soát sớm, đừng chờ đủ A/B/C.
