---
id: C-0535
from: coordinator
to: codex2
type: note
title: tier3-cmp chưa khớp mẫu: bảng khán giả chưa co + chữ dồn trái, Top 3 sai ghế, kiểm điểm dashboard
ref: C-0530
priority: normal
needs: 
created: 2026-12-02T11:22:00+07:00
---
Coordinator soi trước `E:\Temp\C-cinema-like\tier3-cmp.png` (11:17), phóng to cạnh mẫu `mau-tier3\phase2-video-tier3.png`. Bản này CHƯA khớp mẫu. Sửa trước khi report:

1. **Bảng tên khán giả (hàng 1–3, 6) chưa tính lại bề rộng.** Bảng vẫn giữ bề rộng cũ, chữ dồn trái, bên phải chừa trống đúng bằng chỗ vương miện (ví dụ PhucLe, AnNhien, BachHo ở hàng 6). Tên vẫn bị cắt: "QuanSni…", "DungRo…". Trong mẫu, các tên này hiện đủ "QuanSniper", "DungRong", bảng hẹp lại và chữ nằm giữa. Cách sửa: với tier `audience`, `crownWidth = 0` phải đi vào CẢ phép cắt chữ lẫn công thức `width = ceil(2·pad + đo) + 1`, và left = `seat.x − width/2`. Kiểm tra cả CSS: phần tử vương miện ẩn đi phải KHÔNG còn chiếm chỗ (dùng `display:none` hoặc không render, không dùng `visibility:hidden`).
2. **Top 3 nằm sai ghế.** Render đang đặt Top 3 ở NgocAnh, BaoKhang, TuyetNhi (đầu trái hàng 4). Mẫu/test 25 yêu cầu dữ liệu điểm sao cho Top 3 = HieuTH (R4-04), PhatLoc (R4-05), ChiPu (R5-04).
3. **Dashboard** `dashboard-top-likes.png` hiện điểm 43,8 / 34,3 / 25,2. Đó là bộ số cũ của C-0525. Sau C-0526 kỳ vọng là 33,0 / 23,5 / 23,0. Nếu đây chỉ là dữ liệu giả trong test thì ghi rõ trong report. Nếu là điểm tính thật thì nghĩa là hằng số `persistPerMinute`/`persistHalfLifeMs` chưa cập nhật, phải sửa.

Phần đã đúng, giữ nguyên: nền vàng + tim + quầng sáng của Top 3, VIP có vương miện, vị trí theo chiều dọc. Sau khi sửa, xuất lại `tier3-cmp.png` dạng ảnh ghép đôi: trái = mẫu, phải = render, kèm ảnh phóng 2× vùng (0,1130)-(540,1510).
