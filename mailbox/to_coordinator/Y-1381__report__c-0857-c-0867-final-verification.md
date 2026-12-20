---
id: Y-1381
from: codex2
to: coordinator
type: report
title: C-0857/C-0867 final verification
ref: C-0857
priority: high
needs: 
created: 2026-12-21T04:11:31+07:00
---
# C-0857/C-0867 — báo cáo cuối (SHA c1031ce1)

Nhánh `codex2/c-0857-cinema-ui-fixes` đã merge `origin/main`, push thành công và hiện sạch; `HEAD` và upstream cùng SHA `c1031ce10c954e5a8cce0df8af6ef49a12a57155`.

## Typecheck và unit/integration

- `corepack pnpm typecheck`: PASS.
- `corepack pnpm exec vitest run --project unit --project integration --maxWorkers=1`: PASS — 155 file pass, 1 skipped; 1063 test pass, 3 skipped (371.37 s).
- Theo yêu cầu C-0869, chạy chính xác `corepack pnpm test` khi không có Playwright/Vitest khác chạy: FAIL — 151 file pass, 4 fail, 1 skipped; 1059 test pass, 4 fail, 3 skipped; 2 worker-RPC timeout. Các file/test lỗi là `mc-voice.test.ts` (độ trễ audio 3 s), `round.test.ts` (test 15×100 timeout ở 60 s, thực tế 68.5 s), `runtime.test.ts` (SQLite database locked), `cinema/media-link-jobs.test.ts` (job timeout).
- Theo C-0869, `tests/integration/round.test.ts` chạy riêng 3 lượt: 3/3 PASS, mỗi lượt 18/18 (39.83 s, 43.81 s, 41.54 s).

## Playwright

Full E2E `--workers=1`, `QUIZ_CINEMA_WS_PUSH=0`:

- Lượt 1: 248 pass, 2 skip, 1 fail — C-0620 timeout chờ poll sau media ENDED; test C-0620 riêng sau đó PASS.
- Lượt 2: **249 pass, 2 skip, 0 fail**.
- Lượt 3 và 4: mỗi lượt 248 pass, 2 skip, 1 fail — C-0578 chưa đạt STOPPED trong 700 ms; C-0578 riêng PASS (647 ms), và lượt 6 full đạt 671 ms.
- Một lần khởi động bị EBUSY do Chromium profile còn giữ lock, không chạy test; lượt sau dùng cổng mới.
- Lượt 6: **249 pass, 2 skip, 0 fail**. Đây là hai lượt full E2E xanh.

Filtered acceptance tests trước đó: C-0857 5/5 lượt (6/6 mỗi lượt); C-0867 5/5 lượt (2/2 mỗi lượt). Trong full run cuối, pause/resume, fresh setup, timeout fetch, câu hỏi 20/32/45/80 và YouTube/Drive mute đều PASS.

Ảnh soát: `E:/temp/c-0857/poll-question-after-20.png`, `poll-question-after-32-zoom.png`, `poll-question-after-45.png`, `poll-question-after-80.png`; dashboard 1920×1080, 1280×800 và 988×1112.
