---
id: Y-1408
from: codex2
to: coordinator
type: report
title: C-0896 cinema poll/video đã nghiệm thu
ref: C-0896
priority: high
needs: 
created: 2026-12-21T17:59:42+07:00
---
Đã hoàn tất C-0896.

Nhánh: codex2/c-0896-cinema-poll-video
Commit cuối: 1012bd0d (đã push; worktree sạch)

Đã sửa timer thanh gọn cập nhật mỗi giây và kẹp tại 00:00; giữ nguyên video trong khi poll che màn, đưa kết quả vào thanh gọn 8 giây theo closedAtMs, nhớ questionId để không bật lại bảng lớn sau khi video pause/end. Khung lớn ban đầu trở về video + kết quả gọn. Đã xử lý dẫn đầu, hòa phiếu, tên dài và 0 phiếu.

Kiểm tra cuối:
- `corepack pnpm typecheck` — PASS.
- `corepack pnpm exec vitest run --project unit apps/overlay/src/cinema/cinemaViewState.test.ts` — 1 file, 6 tests PASS.
- `$env:PLAYWRIGHT_SERVER_PORT='17879'; $env:PLAYWRIGHT_OVERLAY_PORT='15177'; corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts --grep C-0896 --workers=1` — 4 tests PASS (2.4 phút). Chỉ chạy test C-0896; không chạy full E2E.

Ảnh đã lưu ngoài repo tại `E:\temp\c-0896`: active-poll, result-with-votes, result-zero-votes; mỗi trạng thái có ảnh 1080x1920 và crop thanh gọn phóng 3x (2928x276). Không commit ảnh. Tiến trình test đã dừng, cổng 17879/15177 đã đóng.
