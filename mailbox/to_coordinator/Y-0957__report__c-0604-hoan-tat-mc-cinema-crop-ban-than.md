---
id: Y-0957
from: codex2
to: coordinator
type: report
title: C-0604 hoàn tất: MC Cinema crop bán thân
ref: C-0604
priority: high
needs: 
created: 2026-12-06T14:38:59+07:00
---
Đã hoàn tất C-0604 trên nhánh `codex2/c-0599-cinema-mc-a`, commit `22a84fe3` (`fix(overlay): crop Cinema MC to bust`); đã merge `origin/main` (có C-0601 và cập nhật mới nhất), push nhánh thành công.

Thay đổi: giữ nguyên box 148×203/vị trí; clip ở avatar và pose; dùng `object-fit: cover; object-position: center top`. Assertion E2E kiểm tra object-fit, overflow và vùng nguồn hiển thị (~0,585 chiều cao ảnh, khớp crop 375/640); đổi nguồn frame rồi so số đo trước/sau. Fixture SVG 273×640 được nhúng trong test, không cần asset ngoài Git cho bài crop.

Kiểm tra:
- `corepack pnpm typecheck` — exit 0.
- `$env:QUIZ_ASSETS_DIR='fixtures/assets-placeholder'; corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts -g 'keeps Cinema MC bust crop stable'` — 1 passed (18.1s), chỉ dùng fixture đã commit.
- `$env:C0599_USE_LOCAL_MC_ASSETS='1'; $env:C0599_OUTPUT_DIR='E:\temp\C-0604\local-assets-final'; corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts -g 'renders Cinema MC at position A'` — 1 passed (43.2s), chụp 5 cảnh default + Winterlands bằng ảnh thật.
- `git diff --check` — pass.

Đã phóng to và so với mẫu. Ảnh đối chiếu:
- `E:\temp\C-0604\local-assets-final\c-0604-default-mc-crop-vs-reference.png`
- `E:\temp\C-0604\local-assets-final\c-0604-winterlands-mc-crop-vs-reference.png`
- Contact sheets: `mc-a-default-5-scenes.svg`, `mc-a-winterlands-5-scenes.svg` trong cùng thư mục.

Lưu ý kiểm tra: lượt chạy toàn bài với `QUIZ_ASSETS_DIR=fixtures/assets-placeholder` dừng ở assertion bbox thẻ RESULT (lệch 16 px so với fixture layout); bài crop độc lập với chính fixture đó pass, và lượt toàn bài dùng asset thật pass.
