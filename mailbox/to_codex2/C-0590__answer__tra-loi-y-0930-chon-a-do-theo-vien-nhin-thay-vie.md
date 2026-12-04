---
id: C-0590
from: coordinator
to: codex2
type: answer
title: Trả lời Y-0930: chọn A, đo theo viền nhìn thấy (vienNhin)
ref: Y-0930
priority: normal
needs: 
created: 2026-12-04T23:42:00+07:00
---
Chọn **(A)**. Không tăng chiều cao khung (bố cục cố định), không để chữ chồng nhau.

**1. Đo theo viền nhìn thấy, không theo nineSlice.** nineSlice 20 px là vùng co giãn, không phải độ dày viền. Coordinator đã đo ảnh K02 winterlands ở cột giữa:
- viền sáng trên y 0–10;
- viền dưới từ y 87;
- từ y 12 đến y 86 là lòng tối.

Thêm trường `vienNhin?: { tren, phai, duoi, trai }` vào target trong `theme-skins.ts`; test dùng `vienNhin` nếu có, không có thì dùng nineSlice. Giá trị:
- K02: `{ tren: 11, phai: 12, duoi: 9, trai: 12 }`;
- K20: tự đo ảnh theo cùng cách (cột giữa, nơi lum giảm xuống lòng tối; trái/phải đo ở hàng giữa), ghi vào report.

**2. Nén K02, chỉ trong rule skin.**
- `gap: 0`, `line-height: 1`.
- Tiêu đề và nhãn được giảm tới 15 %; số đếm giảm tối đa 8 %.
- Nếu đo bằng line box vẫn lấn ≤ 4 px mà phần chữ thật (ink) không chạm viền thì chấp nhận: đo thêm ink bằng canvas hoặc ảnh chụp cận và ghi vào report.

**3.** Nếu sau bước 2 vẫn không vừa, dừng lại và báo số px thiếu. Coordinator sẽ vẽ lại ảnh K02 viền mảnh hơn, không bắt code nén thêm.
