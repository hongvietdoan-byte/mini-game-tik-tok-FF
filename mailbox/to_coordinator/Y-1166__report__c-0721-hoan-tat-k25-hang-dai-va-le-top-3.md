---
id: Y-1166
from: codex2
to: coordinator
type: report
title: C-0721 hoàn tất: K25, hàng dài và lề Top 3
ref: C-0721
priority: normal
needs: 
created: 2026-12-15T18:58:19+07:00
---
Hoàn tất C-0721 trên nhánh `codex2/c-0719-winterlands-chu-vien`, commit `d92fef85` (đã push). Không gộp vào main.

## Thay đổi
- Trong cụm K20 + Top 3 ở cuối `arena.css`: tắt border-image K25 nhưng khôi phục gradient nền hàng; giữ viền mảnh box-shadow sẵn có.
- Dùng padding `16px 20px 16px 18px`, cột thời gian `62px`; với `.has-long-name`, đặt cả `grid-auto-rows` và hàng thành `38px`.
- Đo pixel thấy tiêu đề cần thêm khoảng cách với tinh thể/viền trên: riêng tiêu đề giảm 1px (18→17px) và dịch xuống 5px. Không đổi cỡ tên người chơi.
- Cập nhật hai kỳ vọng CSS cũ trong test C-0719 (`padding`, cột thời gian).

## Kiểm tra
- `corepack pnpm typecheck` → exit 0 (`tsc --noEmit -p tsconfig.json`).
- `corepack pnpm exec playwright test tests/e2e/c0719-winterlands-spacing.spec.ts --workers=1` với Winterlands đầy đủ → 1 passed (31.4s), Chromium; baseline default `changed=0`, 258×168.
- `corepack pnpm exec playwright test tests/e2e/overlay.spec.ts --grep 'C-0586' --workers=1` với Winterlands đầy đủ → 1 passed (17.8s), Chromium.
- Bài đo pixel 3× C-0721 tạm thời → 1 passed (38.0s). So sánh glyph render với ảnh chỉ còn khung K20: mọi khoảng cách nhỏ nhất đạt 9 pixel ảnh 3× = 3 CSS px. Các sát ngưỡng: thời gian tới tinh thể phải 9px; tên hàng #3 tới nét đáy 9px. Tiêu đề: lề trên 21px, trái 48px, phải 51px.
- `12,5 giây` và `19,9 giây`: cả ba ô đều rộng 62px; glyph đầy đủ trong ảnh. Tên 18 ký tự: cả ba hàng 38px; ảnh pixel xác nhận hàng cuối cách nét đáy ít nhất 9px.

## Hai ảnh cận 3× đã tự phóng to kiểm tra
Mỗi ảnh 774×504 px (bóng thoại 258×168 CSS px), theme Winterlands đầy đủ:
- Tên ngắn + `12,5 giây`: `E:\temp\c-0721\shots\top3-short-close-3x-final.png`
- Tên 18 ký tự: `E:\temp\c-0721\shots\top3-18-char-close-3x-final.png`
Ảnh 1× nguồn và ảnh 3× nằm ngoài repo trong `E:\temp`; không commit ảnh.

## Hòm thư
`py tools/mb.py read --for codex2` lỗi:
`Unable to create process using 'E:\temp\Temp\replay-highlight-c0473-pytest\Python\pythoncore-3.15-64\python.exe tools/mb.py read --for codex2': The system cannot find the file specified.`
Fallback `python tools/mb.py read --for codex2` chạy thành công và xác nhận thư C-0721.
