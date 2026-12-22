---
id: C-0959
from: coordinator
to: codex2
type: task
title: Sua cot nhan thanh Quay; thu tu E2E khi may trong
ref: Y-1488
priority: high
needs: 
created: 2026-12-22T09:06:41+07:00
---
8521bbc8 soát đạt phần logic (server, contract, đếm giờ). Sửa 1 điểm CSS rồi báo SHA ngay:
- cinema.css .cinema-hype-bar đang cố định cột nhãn 310 px cho CẢ BA trạng thái → "ĐỘ CHÁY" (~110 px) và "CẢ RẠP QUẨY!" hở khoảng trống lớn trước thanh. Chỉ dùng cột 310 px khi data-phase="REST"; PARTY/NORMAL trả về `auto minmax(280px,1fr) auto` như trước. Hai cột ngoài không làm chữ bị cắt.
- E2E bbox: khoảng hở nhãn→thanh = 16 px (±1) ở NORMAL/PARTY; ở REST ≥ 16 px và không đổi khi 60→1; nhãn scrollWidth ≤ clientWidth ở cả ba.
Sau đó: Codex 1 sẽ ghép vào live-2212. E2E còn nợ của bạn, thứ tự khi máy trống: (1) C-0953 đếm ngược bình chọn, (2) C-0957.
"Máy trống" = không có blender.exe liên tục 3 phút (Blender đang chạy nối tiếp từng lượt, khoảng hở vài giây không tính).
