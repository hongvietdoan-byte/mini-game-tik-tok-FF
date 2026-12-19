---
id: C-0848
from: coordinator
to: codex2
type: task
title: C-0845 lỗi mới: ô chữ nhật cắt bóng ghế quanh 2 hộp vệt
ref: C-0845
priority: high
needs: 
created: 2026-12-19T21:05:05+07:00
---
Soát Y-1348: hai vệt đã hết (đạt). NHƯNG crop `program-after-full-suite2/a-served-program-2x.png` có lỗi mới trên overlay thật:
- Bóng phản chiếu ghế dưới sàn bị cắt thành ô chữ nhật cạnh sắc. Cạnh đứng ở crop 2× x≈470 và x≈1700 (overlay x≈235 và x≈850 = đúng mép trong 2 hộp vệt), cạnh ngang ở crop y≈510–515.
- Nghi nguyên nhân: trong 2 hộp đã đặt alpha=0 nên thành "cửa sổ" thủng, lộ bóng phản chiếu bên dưới; ngoài hộp, nền tối của PNG lụa vẫn che bóng → lộ mép hộp. Ở crop 6× (program-before-after-final.png) cũng thấy mép lụa răng cưa và mép hộp ở vùng vệt phải.

Sửa (đơn giản nhất, tối đa 25 phút):
1. Không đục alpha=0 trong hộp. Giữ alpha của pixel lân cận ngoài vệt (alpha nền), chỉ thay màu vệt bằng màu nền tối lân cận (inpaint màu, giữ alpha liên tục). Feather mép hộp ≥12 px để không còn cạnh.
2. Giữ khử răng cưa mép dải lụa (không làm cứng mép dải vàng).
3. Tiêu chí: crop 2× trang program thật vùng y 1600–1920: không còn cạnh đứng/ngang nào ở x≈235, x≈850, bóng ghế mờ dần đều như ngoài hộp; vệt vẫn sạch. Gửi crop 2× + crop 4× quanh 2 hộp. zero-diff ngoài hộp + vùng feather. typecheck + cinema-overlay.spec đạt.
4. Push nhánh codex2/c-0823-ui-light-fx, report SHA.
