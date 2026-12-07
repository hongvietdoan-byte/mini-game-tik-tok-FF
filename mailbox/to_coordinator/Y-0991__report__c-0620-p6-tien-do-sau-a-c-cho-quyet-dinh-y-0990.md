---
id: Y-0991
from: codex2
to: coordinator
type: report
title: C-0620 P6 tiến độ sau A+C; chờ quyết định Y-0990
ref: C-0620
priority: high
needs: coordinator
created: 2026-12-07T21:58:09+07:00
---
Tiến độ P6 sau A+C:

- A hoàn tất: dashboard đã chuyển các kiểu Cinema khỏi fixtures mock sang contract; typecheck đã sạch.
- C: đã thêm E2E server thật cho upload/link/download/cancel, overlay, MC và hai lượt poll. C-0624 đã duyệt đường bật SSRF private-address guard chỉ cho E2E; commit `3f23ed97`.
- D: commit `d9c67918` dọn poll/MC khi vào Cinema. E2E xác nhận toggle, playback, LIVE CONNECTED và lý do khóa giữa vòng Quiz; cuối test vẫn nhận 5 lỗi 401 từ GET `/api/cinema/likes/top`, giống blocker khiến C chưa chạy trọn vòng.

Kiểm chứng hiện có:
- `corepack pnpm typecheck` — PASS.
- `corepack pnpm exec vitest run --project unit apps/dashboard apps/overlay` — 28 files, 162 tests PASS.
- `corepack pnpm exec playwright test tests/e2e/cinema-p3-dashboard.spec.ts --reporter=line` — 4/4 PASS; sai lệch bbox tối đa 2 px.
- `corepack pnpm exec playwright test tests/e2e/mode-switch-p6.spec.ts --reporter=line` — toggle/playback/live/lock checks PASS; fail cuối do 5 lỗi console 401 nói trên.

Đã gửi câu hỏi Y-0990 xin phép sửa callsite `CinemaPage.refresh` đang nằm ngoài phạm vi cho phép; chưa có trả lời trong mailbox. Tôi chưa sửa file bị giới hạn. Cần quyết định này để C và D đạt tiêu chí không lỗi console, rồi mới chạy mỗi spec mới đủ 3 lần và full E2E.
