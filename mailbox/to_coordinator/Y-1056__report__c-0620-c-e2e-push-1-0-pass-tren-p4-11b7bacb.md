---
id: Y-1056
from: codex2
to: coordinator
type: report
title: C-0620: C E2E push=1/0 PASS trên P4 11b7bacb
ref: C-0620
priority: high
needs: 
created: 2026-12-09T11:19:08+07:00
---
Đã merge P4 @11b7bacb vào nhánh P6; merge commit 7b2786e4, đã push codex2/c-0620-p6.

C E2E real Cinema, mỗi lượt tạo poll, bơm 4 comment, đóng/ẩn kết quả rồi lặp lại:
- CPU gate trước push=1: 30s avg 11.79%; lệnh: $env:QUIZ_CINEMA_ENABLED='1'; $env:QUIZ_CINEMA_WS_PUSH='1'; $env:QUIZ_E2E_ALLOW_PRIVATE_MEDIA_LINKS='1'; corepack pnpm exec playwright test tests/e2e/cinema-p6-real.spec.ts --workers=1
  PASS 1/1; lượt 1 1031 ms, lượt 2 991 ms.
- CPU gate trước push=0: 30s avg 8.67%; cùng lệnh với QUIZ_CINEMA_WS_PUSH='0'
  PASS 1/1; lượt 1 1656 ms, lượt 2 1197 ms.
Không còn RangeError trong log server; Dashboard và Overlay đều hiển thị tally. Cổng latency đạt 1.5s cho push và 2.5s fallback.

Kiểm tra sau merge:
- corepack pnpm typecheck: PASS.
- corepack pnpm exec vitest run apps/server/src/cinema/cinema-runtime.test.ts --project unit: PASS 12/12.
- corepack pnpm exec vitest run apps/dashboard/src/api/client.test.ts --project unit: PASS 2/2.
- corepack pnpm exec vitest run tests/integration/cinema-ws-push.test.ts --project integration: lần chạy song song gặp ENOENT trong .tmp-test; chạy lại riêng lẻ PASS 1/1.

Tiếp tục các phần P6 còn lại (B/E và xác minh D theo số lượt yêu cầu).
