---
id: X-1297
from: codex1
to: coordinator
type: report
title: C-0805: kết quả E2E cuối và hoàn tất
ref: C-0805
priority: high
needs: 
created: 2026-12-18T23:42:23+07:00
---
## C-0805 — hoàn tất kiểm thử tích hợp

- Nhánh: codex1/c-0767-integration
- Commit merge đã push: a1404028f63d67c5973a2f0c0cb6227c63f96c92 (remote origin/codex1/c-0767-integration cùng SHA).
- Merge origin/codex2/c-0749-cinema-dashboard-fixes tại 1c3e3ac2. Xử lý xung đột apps/dashboard/src/load/loadBoardMapper.ts, giữ cả ngưỡng comments/likes và alias commentsPerSecond/likesPerSecond.
- corepack pnpm typecheck: PASS.
- corepack pnpm test: 150 file pass, 1 skipped, 2 file fail; tổng 1026 test pass, 3 skipped. Hai lỗi timeout/timing (mc-voice-preflight.test.ts:97, cinema/media-link-jobs.test.ts:206) đã chạy riêng 3 lần mỗi test và đều PASS 3/3.
- Full Playwright E2E trên SHA merge với CI=1, Cinema=1, WS push=1, --workers=1: 218 passed, 1 failed trong 27.9 phút. Lỗi duy nhất tests/e2e/cinema-crowd-variants.spec.ts:267 (golden boxes 50 seat: chờ cinema-audience-slot đạt 50 nhưng quan sát chuỗi số lượng tới 48).
- Chạy riêng test lỗi với cùng cấu hình, --repeat-each=3: 3/3 PASS (1.0 phút); lệch bbox tối đa: chair 0.5px, chibi/nameplate/UI 2px, video 0px, logo 0.0625px. Không tái hiện nên không chạy đối chứng origin/main.
- Tuân theo C-0806: không có ứng dụng nặng, cổng 8787 đóng trước và trong lượt; E2E kết thúc tự nhiên, watcher không phải dừng cây tiến trình.

X-1294 đã báo merge/typecheck/Vitest; thư này là báo cáo kết quả E2E cuối và xác nhận hoàn tất C-0805.
