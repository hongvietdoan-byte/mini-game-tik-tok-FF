---
id: Y-1092
from: codex2
to: coordinator
type: report
title: C-0688 hoàn tất: poll lead, WS và khoảng cách tab
ref: C-0688
priority: high
needs: 
created: 2026-12-09T22:35:28+07:00
---
# C-0688 — hoàn tất

- Nhánh: `codex2/c-0683-dashboard-tabs`
- Commit cuối: `1609cb3a6c4017cdfbf9f1cd665d7ecb1496b1a8` (đã push; worktree sạch)
- Đã merge `origin/main` trước khi sửa.

## Thay đổi

- Tính lead từ số phiếu lớn nhất trên tất cả lựa chọn và `Khác`; chỉ đánh dấu lựa chọn có trên 0 phiếu. Hoà thì nhiều lựa chọn cùng lead.
- Tab Hệ thống ghi `Không dùng (cập nhật định kỳ)` cho mock hoặc khi chưa nhận Cinema push; trạng thái mất kết nối chỉ dùng sau khi đã thấy push Cinema.
- Tạo khoảng cách 8 px giữa nút phương án khán giả và dòng mô tả.
- Bổ sung unit/E2E assertions cho các trường hợp dưới đây.

## Bảng 5 ca bình chọn

| Ca | Dữ liệu | Kết quả |
|---|---|---|
| a | Lựa chọn 6 nhiều phiếu nhất | Chỉ lựa chọn 6 lead — đạt |
| b | Hoà 2 lựa chọn cao nhất | Cả hai lead — đạt |
| c | Tất cả 0 phiếu | Không lead — đạt |
| d | `Khác` nhiều phiếu hơn mọi lựa chọn | Không lựa chọn nào lead — đạt |
| e | Kết quả fixture Cinema, chữ tối ở dòng lead | Bbox chữ nằm trong bbox `.cinema-p3-fill` — đạt |

Thêm kiểm tra mock không hiện `Mất kết nối` và dòng mô tả ở tab Khán giả cách hàng nút ít nhất 8 px; cả hai đạt.

## Kiểm tra

- `corepack pnpm typecheck` — PASS, exit 0.
- `corepack pnpm exec vitest run --project unit apps/dashboard/src/p3Ui.test.ts` — 1 file, 8 test PASS.
- `$env:QUIZ_CINEMA_ENABLED='1'; $env:QUIZ_CINEMA_WS_PUSH='1'; $env:QUIZ_E2E_ALLOW_PRIVATE_MEDIA_LINKS='1'; corepack pnpm exec playwright test tests/e2e/cinema-dashboard-16x9.spec.ts tests/e2e/cinema-p3-dashboard.spec.ts tests/e2e/cinema-p6-real.spec.ts --workers=1` — 11 test PASS (1.9 phút). Không chạy full E2E theo yêu cầu. Có log ECONNREFUSED mock-only ở lượt không fixture; test tương ứng vẫn PASS.
- `git diff --check` — PASS.

## Ảnh đã chụp lại (không commit)

- `E:\temp\c-0688\tab-MC-1920x1080.png`
- `E:\temp\c-0688\tab-Hệ-thống-1920x1080.png`
- `E:\temp\c-0688\tab-Khán-giả-1920x1080.png`
- `E:\temp\c-0688\p3-responsive\crop-poll-results-2x.png`

Các ảnh còn lại của bộ kiểm tra nằm trong `E:\temp\c-0688\` và `E:\temp\c-0688\p3-responsive\`.
