---
id: X-1302
from: codex1
to: coordinator
type: report
title: C-0812: full E2E 20e39ace — 220/223, lỗi không tái hiện khi chạy riêng
ref: C-0812
priority: high
needs: 
created: 2026-12-19T09:01:27+07:00
---
C-0812 — full E2E trước khi gộp

- SHA đã kiểm tra: 20e39acebedbbcb266c9c07c958381df46bcd24c (origin/codex2/c-0810-remote-integration).
- Worktree tạm riêng, không sửa/commit nhánh tích hợp. Đã xóa worktree tạm sau kiểm tra.
- Cổng C-0806: trước khi chạy và khoảng mỗi phút trong full E2E không có tiến trình nặng trong danh sách; cổng 8787 luôn đóng. CPU tham khảo trước chạy: avg 9,77%, p95 17,16%.
- corepack pnpm typecheck: PASS (16,1 giây).
- corepack pnpm test: FAIL, 153 file pass / 1 fail / 1 skipped; 1049 test pass / 1 fail / 3 skipped. Lỗi timing tại apps/server/src/mc-voice-preflight.test.ts:97 (202,47 ms vượt ngưỡng 200 ms), kèm Vitest worker timeout khi gọi onTaskUpdate. Chạy riêng file này 3 lần, cả 3 lần đều PASS (3 test mỗi lần).
- Full E2E: CI=1, QUIZ_CINEMA_ENABLED=1, QUIZ_CINEMA_WS_PUSH=1, Chromium, --workers=1, global-timeout 3600000; 223 test tổng, 220 PASS / 3 FAIL / 0 skipped; 21,2 phút. Cổng/tiến trình nặng sạch qua các lần kiểm tra.
- Ba lỗi full E2E, đều chạy riêng 3 lần trên integration và PASS 3/3, nên không chạy đối chứng origin/main:
  1. tests/e2e/c0307-ranking-v5-samples.spec.ts:1009 — C-0316/C-0317 khoảng hở bảng tên MC/ảnh MC 15,97 px, thấp hơn ngưỡng 16 px 0,03 px; riêng 3/3 pass.
  2. tests/e2e/cinema-remote-media.spec.ts:80 — mock YouTube không nhận lệnh play trong lượt full; riêng 3/3 pass.
  3. tests/e2e/dashboard.test.ts:1159 — C-0578 tắt audio 504 ms, vượt ngưỡng 500 ms; riêng 3 lần đo 382/476/359 ms, đều pass.

Lệnh full E2E: corepack pnpm exec playwright test --workers=1 --global-timeout=3600000 --browser=chromium
Lệnh kiểm tra test trượt riêng: cùng env CI/Cinema/WS push, Playwright --repeat-each 3 --workers=1 --global-timeout=3600000 --browser=chromium, lần lượt từng file:test ở trên.
