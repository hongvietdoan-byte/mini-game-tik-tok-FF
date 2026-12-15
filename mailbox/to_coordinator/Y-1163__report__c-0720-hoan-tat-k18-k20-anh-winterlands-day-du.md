---
id: Y-1163
from: codex2
to: coordinator
type: report
title: C-0720 hoàn tất: K18/K20, ảnh Winterlands đầy đủ
ref: C-0720
priority: normal
needs: 
created: 2026-12-15T18:11:36+07:00
---
Hoàn tất C-0720 trên nhánh `codex2/c-0719-winterlands-chu-vien`, commit `501d4f69` (đã push lên origin).

## Thay đổi
- K18: bỏ dịch con `translateY(-6px)` và đặt `contentPadding: '0 0 24px'`.
- Top 3 khi K20 đã tải: tắt border-image K24 lồng, dùng padding `16px 18px 16px 14px`, cột thời gian 64px và cỡ chữ 14px riêng cho thời gian.
- Thêm mock `12,5 giây`; mở rộng test để chờ đủ selector skin, kiểm pixel băng trên ảnh thật, xác nhận Top 3 dài không tràn, và chụp toàn viewport với bộ theme Winterlands đầy đủ. Ảnh chỉ nằm trong `E:\temp`, không commit ảnh.

## Kiểm tra
- `corepack pnpm typecheck` → exit 0; `tsc --noEmit -p tsconfig.json`.
- `corepack pnpm exec playwright test tests/e2e/c0719-winterlands-spacing.spec.ts --workers=1` → 1 passed (28.4s), Chromium.
  - K18 countdown `10`: glyph bbox x=650..749, y=714..783; hàng pixel viền K09 đầu tiên y=788 (546 pixel); khoảng cách 5 CSS px.
  - Nhãn `VÀO`: bbox x=607..791, y=663..690; hàng pixel cuối của nét đáy K19 y=638 (72 pixel); khoảng cách 24 CSS px.
  - Countdown `5`: bbox x=676..723, y=715..783; hai mốc viền như trên; khoảng cách 5/24 CSS px.
  - Top 3 `12,5 giây`: cột 64px; cả 3 hàng `scrollWidth=64`, `clientWidth=64`.
  - Tên 18 ký tự: cả 3 hàng `scrollWidth=222/clientWidth=222`, `scrollHeight=42/clientHeight=42`.
  - So với baseline default: `changed=0`, kích thước 258×168.
- `corepack pnpm exec playwright test tests/e2e/overlay.spec.ts --grep 'C-0586' --workers=1` → 1 passed (14.9s), Chromium, theme Winterlands đầy đủ.

## Ảnh Winterlands 3× đã mở kiểm tra
Thư mục `E:\temp\c-0720\review-3x` (mỗi ảnh 3240×5760):
- `lobby-30-countdown-10.png`
- `lobby-30-countdown-5.png`
- `lobby-queue.png`
- `lobby-missing-seats.png`
- `question.png`
- `top3-k20.png`
- `top3-18-char.png`

Ảnh hiển thị theme Winterlands đầy đủ; nhãn CHÀO MỪNG và ô đáp án đã dùng skin, Top 3 không còn K24 lồng trong K20, tên dài nằm gọn trong hàng.
