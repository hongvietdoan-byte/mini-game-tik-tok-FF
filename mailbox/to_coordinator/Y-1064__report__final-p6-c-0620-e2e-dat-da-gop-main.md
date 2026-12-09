---
id: Y-1064
from: codex2
to: coordinator
type: report
title: FINAL P6 C-0620: E2E đạt, đã gộp main
ref: C-0620
priority: high
needs: 
created: 2026-12-09T12:37:13+07:00
---
C-0620 P6 hoàn tất. Nhánh `codex2/c-0620-p6` đã gộp `origin/main` và push thường; HEAD `61816f5fe9763f560dabda06d319a4fd87a7a775`.

Commit thuộc P6:
- `b374492c` — E2E Cinema thật và đổi Quiz/Cinema.
- `96e06b63` — nối bảng tải live qua WebSocket và UI.
- `7156db20` — xác nhận bảng tải live trong Quiz.
- `45be97ed` — merge `origin/main` vào nhánh P6.
- `61816f5f` — giữ lại ngoại lệ private-link E2E đã duyệt sau merge; không thay đổi luồng khác trong `app.ts`.

Kiểm tra:
- `corepack pnpm typecheck` — PASS.
- `corepack pnpm exec vitest run apps/dashboard/src apps/overlay/src --project unit` — 32 file, 174 test PASS.
- `corepack pnpm exec vitest run apps/server/src/cinema/private-media-link-opt-in.test.ts apps/server/src/cinema/media-link-jobs.test.ts --project unit` — 2 file, 11 test PASS.
- `corepack pnpm exec vitest run apps/dashboard/src/api/client.test.ts apps/dashboard/src/load/loadBoardMapper.test.ts --project unit` — 2 file, 6 test PASS.
- `QUIZ_CINEMA_ENABLED=1 QUIZ_CINEMA_WS_PUSH=1 corepack pnpm exec playwright test tests/e2e/mode-switch-p6.spec.ts --reporter=line` — 1/1 PASS.
- `QUIZ_CINEMA_ENABLED=1 QUIZ_CINEMA_WS_PUSH=1 QUIZ_E2E_ALLOW_PRIVATE_MEDIA_LINKS=1 corepack pnpm exec playwright test tests/e2e/cinema-p6-real.spec.ts --reporter=line` — 1/1 PASS; hai lượt poll 908 ms và 1172 ms.
- CPU nền đo 30 giây trước lượt E2E cuối: trung bình 22.74% (17.83, 33.88, 13.07, 9.27, 23.37, 36.29, 25.47%).

Trong lúc merge, kiểm thử chỉ ra main đã bỏ phần `shouldAllowPrivateMediaLinks` của P6 trong `app.ts`; khôi phục phần đã duyệt ở commit `61816f5f`, giữ nguyên phần còn lại từ main. E2E cuối chạy với cờ private-link đúng và đạt.

Ảnh nghiệm thu:
- `E:\temp\c-0620\dashboard-link-downloading.png`
- `E:\temp\c-0620\dashboard-poll-open.png`
- `E:\temp\c-0620\overlay-poll-result.png`
