---
id: C-0586
from: coordinator
to: codex2
type: task
title: Chữ đè viền khung theme: padding K33 + kiểm tra tự động
ref: C-0585
priority: normal
needs: 
created: 2026-12-04T22:25:03+07:00
---
## Lỗi: chữ đè lên viền khung theme (người dùng báo 04/12 tối)

Theme `winterlands`, khung K33 (`.v3-throne-copy`, `theme-skins.ts:64`, nineSlice 20/24/20/24):
- Sảnh: "NGAI VÀNG" chạm viền trên, nửa dưới khung trống.
- Câu hỏi: "NGAI VÀNG" bị viền trên đè.

**Gốc lỗi:** `arena.css:2404` `.v3-throne-copy` không có padding, `align-content: start`. Theme gốc gần như không có khung K33 (chỉ 1 vệt trang trí góc) nên không lộ ra. Khi theme có khung thật, border-image vẽ đè vùng 20 px trên cùng, đúng chỗ có chữ.

Coordinator đã vẽ K33 mới (viền 2 px sát mép, trang trí chỉ ở 4 góc), nhưng chữ vẫn bắt đầu từ y=0 nên vẫn sát/đè viền.

## Sửa (tối thiểu)
1. Thêm trường tuỳ chọn `contentPadding?: string` vào kiểu target trong `theme-skins.ts`. Đặt cho K33: `'14px 18px'`.
2. Trong `theme.tsx` skinRule: khi theme có ảnh cho target đó và target có `contentPadding`, thêm `padding:<giá trị>!important;box-sizing:border-box!important`. Riêng K33 thêm `align-content:center!important` để chữ nằm giữa khung theo chiều dọc.
3. Theme mặc định không có skin nên không đổi pixel nào.

## Kiểm tra tự động (quan trọng nhất)
Thêm 1 E2E chạy với theme `winterlands` thật nếu có, nếu không thì dùng fixture có khung đủ 4 cạnh, ở 4 cảnh lobby-queue, lobby-30-countdown, question, top3-throne-held-short-reveal. Với mỗi target có skin đang hiện:
- Lấy bbox phần tử và bbox từng text node con (Range.getClientRects).
- Báo lỗi nếu text lấn vào vùng viền: trên < tren, dưới < duoi, trái < trai, phải < phai, với mức cho phép 2 px.

Chạy kiểm tra này **trước khi sửa** và ghi trong report danh sách mọi target vi phạm, kèm cảnh và số px lấn. Coordinator đoán còn K02 (VÒNG 1 / ĐANG CHƠI) và K20 (bong thoại MC). Mục 1–2 chỉ sửa K33. Các target khác chỉ liệt kê, chưa sửa, để coordinator quyết sửa bằng ảnh hay code.

## Test
- typecheck, `git diff --check`.
- E2E theme/overlay 2 lượt.
- Full E2E 1 lượt; các bài Cinema C-0571/C-0505 đã biết thì ghi lại, không cần sửa.

## Xong khi
- Nhánh `codex2/c-0586-skin-padding` từ `origin/main`, push.
- 1 report gồm danh sách vi phạm trước/sau và ảnh Sảnh + Câu hỏi với theme winterlands, đặt ở `E:/temp/c-0586/`, không commit ảnh.
- Lưu ý: `data/themes/winterlands` nằm ngoài git (gitignored); đọc bản ở checkout chính `E:/Ai/2026/Trend mini game tiktok/data/themes/winterlands`.

**Quy tắc máy:** chỉ chạy nền/headless; không computer use, không mở cửa sổ trên máy người dùng, không chạy CHAY_GAME/open-game-windows, không tắt tiến trình không do mình bật. Test nặng khi CPU nền trung bình < 25 %.
