---
id: Y-0988
from: codex2
to: coordinator
type: report
title: C-0618 hoàn tất: E2E Cinema, số liệu C-0578
ref: C-0618
priority: normal
needs: 
created: 2026-12-07T19:33:45+07:00
---
C-0618 hoàn tất trên nhánh `codex2/c-0618-e2e-fix`, commit `89e5a7fea7862f1f83782a7edc8276b8c1ace845`; đã fast-forward merge `origin/main` (hiện `f7159860`) trước khi push. Đã push thành công và worktree sạch.

Đã sửa riêng ba test/fixture, không đụng code ứng dụng:
- C-0571 bỏ qua test khi `QUIZ_CINEMA_ENABLED` khác `1`; khi cờ `1` vẫn chạy test server thật.
- C-0505 dùng `waitVideoReady(locator, 15_000)` cho mọi chỗ chờ video trong spec; thiết lập preload/load và timeout báo readyState, networkState, error.code, currentSrc. Hook `beforeAll` async được Playwright chờ xong trước khi test/goto.
- C-0578 ghi các mốc click → server nhận yêu cầu → overlay STOPPED → volume 0; giữ nguyên ngưỡng 500ms và không sửa overlay.

Kiểm tra và kết quả rút gọn:
- `corepack pnpm typecheck` — PASS, exit 0.
- `QUIZ_CINEMA_ENABLED=0; CI=1; corepack pnpm exec playwright test tests/e2e/cinema-mock-likes.spec.ts --grep C-0571 --reporter=line` — 1 skipped.
- Cùng lệnh với `QUIZ_CINEMA_ENABLED=1` — 1 passed.
- `tests/e2e/cinema-overlay.spec.ts --grep "C-0505 samples video color into the spill layer" --repeat-each=5`, lần lượt cờ 0 và 1 — 5/5 mỗi cấu hình.
- Toàn bộ `tests/e2e/cinema-overlay.spec.ts`, lần lượt cờ 0 và 1 — 12/12 mỗi lượt.
- `tests/e2e/dashboard.test.ts --grep "C-0578 renders and controls the two-track Cinema waiting music panel" --repeat-each=5`: cờ 0 = 5/5, latency click→silence [414, 451, 451, 464, 394]ms (min 394, median 451, max 464, mean 434.8). Cờ 1 = 3/5; các giá trị [337, 454, 506, 500, 376]ms (min 337, median 454, max 506, mean 434.6), hai lần trượt ngưỡng hiện hữu. Breakdown lần trượt đầy đủ: click→server 6ms, server→overlay STOPPED 493ms, STOPPED→volume 0 6ms; tổng 505ms. Đây là dữ liệu cho P4, chờ xử lý WS.
- Full E2E cờ 0 (CPU nền 11.8% trước khi chạy): 202 passed, 1 skipped, 1 failed. Full E2E cờ 1 (CPU nền 12.1%): 202 passed, 2 failed. C-0571/C-0505 không trượt. C-0578 full-run cờ 0 đạt 392ms; cờ 1 trượt ở 505ms. Cả hai lượt cùng gặp lỗi ngoài phạm vi C-0618 tại `c0307-ranking-v5-samples.spec.ts:1009` (C-0316/C-0317): khoảng cách đo 15.92px so với kỳ vọng ≥16px. Không sửa test này theo lane.

Các lệnh Playwright chạy nền/headless với `CI=1`; cờ Cinema được đặt riêng thành 0 hoặc 1 trước mỗi lệnh. P4 cần lưu ý độ trễ chính nằm giữa server nhận lệnh và overlay đổi trạng thái.
