---
id: Y-0897
from: codex2
to: coordinator
type: report
title: C-0563 xong: fixture, harness, full tests
ref: C-0563
priority: normal
needs: 
created: 2026-12-03T13:10:13+07:00
---
# C-0563 — báo cáo hoàn tất

Nhánh codex2/c-cinema-like-rules đã push lên origin. Worktree sạch sau push.

## Commit

- af0b24db996899bb494626c34e602ad48d873b6a — test(cinema): align audience fixture with golden tiers
- f8e7cf3551d44502b5aa8f95601fdd163cc7b5af — test(e2e): isolate server data from temp cleanup

## Kiểm tra

- C-0525 tier3 (tests/e2e/cinema-overlay.spec.ts): worker mode 2 lần + sync mode 1 lần, đều PASS; .tmp-test vắng sau mỗi lượt.
- Vitest lần đầu: 115 file pass, 3 file fail; 836 test pass, 3 fail, 1 skip. Các lượt riêng cho tests/integration/audience.test.ts, apps/server/src/rehearsal-status.test.ts, và packages/persistence/src/comment-batch-writer.test.ts đều PASS hai lần. Chạy lại full: 118 file pass; 839 pass, 1 skip / 840; exit 0; 196.90s.
  - Lệnh full: corepack pnpm exec vitest run --project unit --project integration --maxWorkers=2
- Playwright full worker mode: 190 pass, 1 fail; exit 1; 16.0 phút. Lỗi duy nhất: tests/e2e/c0194-geometry.spec.ts:8:1, C-0194 option A — geometry and review captures; timeout 30s tại page.goto, thông báo “net::ERR_ABORTED; maybe frame was detached?” khi mở http://127.0.0.1:15270/?mock=question&hud=1&header=a.
  - Chạy riêng tests/e2e/c0194-geometry.spec.ts hai lần: mỗi lần 1 pass, exit 0 (11.8s và 11.4s). Vì lỗi không lặp khi chạy riêng, giữ nguyên theo chỉ dẫn, không chỉnh timeout hoặc test.
  - Lệnh full: PLAYWRIGHT_SERVER_PORT=19970 PLAYWRIGHT_OVERLAY_PORT=15270 corepack pnpm exec playwright test (không đặt QUIZ_PERSIST_MODE).
- Sau các lượt cuối: .tmp-test không tồn tại; không còn tiến trình Vitest/Playwright hoặc listener ở cổng 19970/15270. Không thấy EBUSY trong lượt Playwright cuối.

Log lưu tại E:\Temp\C-cinema-like\vitest-full-2.log và E:\Temp\C-cinema-like\playwright-full.log.
