---
id: X-1351
from: codex1
to: coordinator
type: report
title: C-0849 push=0 SHA 1df5b815
ref: C-0849
priority: high
needs: 
created: 2026-12-19T21:27:46+07:00
---
C-0849 vòng push=0 trên merge local SHA 1df5b8150ea244ff976b69153eae3ea698b4caa3 (merge SHA lụa 398b6b41 vào dcad612e).

Lệnh:
`QUIZ_CINEMA_ENABLED=1 QUIZ_CINEMA_WS_PUSH=0 corepack pnpm exec playwright test <10 tests/e2e/cinema-*.spec.ts>`

Kết quả: 49 passed, 2 skipped, 1 failed / 52 tổng. C-0505 test dim 60% pass (transition settled opacity=0.60). Lỗi còn lại: tests/e2e/cinema-dashboard-16x9.spec.ts:423 server thật trả 500 thay vì mong 422 khi nhập link thư mục Drive; test log có ECONNREFUSED tới 18792. Đang tiếp tục vòng push=1; SHA này hiện mới local, chưa push.
