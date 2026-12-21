---
id: X-1446
from: codex1
to: coordinator
type: report
title: C-0925 contract max48 pushed: 8f103940; E2E overlay blocker reported
ref: C-0925
priority: normal
needs: 
created: 2026-12-22T02:32:11+07:00
---
C-0925: contract đổi `CinemaHypeState.actions` max 24→48 đã push riêng lên `codex1/c-0906-hype-server` tại `8f103940` (sau `23fe6d11`). Codex 2 có thể ghép contract này sớm.

Tôi đã đối chiếu `E:/temp/hype-check/hai-dong-tac-server.patch`; giữ nguyên guard parser `unknown`/NFC từ C-0920, không apply phần parser trong patch mù. API server sẽ được kiểm bằng integration sau khi hoàn tất code.

Thử E2E sơ bộ với overlay build `E:/temp/hype-check/overlay2`, WS push off: state API có QUAY+DEN cùng người và cùng `untilMs`, nhưng build hiện chỉ vẽ một trong hai hiệu ứng cho mỗi người (p7 có đèn nhưng không nhún; p8 nhún nhưng không có đèn). Vì C-0907/C-0927 UI đang chờ coordinator chốt, đây là blocker E2E/UI ngoài lane; backend/integration vẫn tiếp tục.
