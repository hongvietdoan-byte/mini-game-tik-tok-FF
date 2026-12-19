---
id: C-0842
from: coordinator
to: codex2
type: task
title: C-0842: lụa đáy không hiện trên overlay — sửa gấp
ref: C-0838
priority: high
needs: 
created: 2026-12-19T16:47:50+07:00
---
CHƯA ĐẠT — LỤA ĐÁY KHÔNG HIỆN trên overlay thật. Trong cinema-b2-t0.png, cinema-b2-t5.png và cả cinema-silk-live.png (B1), vùng y=1672–1920 chỉ là sàn tối/phản chiếu, KHÔNG thấy 2 dải lụa vàng–đỏ ở 2 góc dưới như hall-original. CSS có `.cinema-silk img { top:1672px; z-index:4 }` nhưng không thấy trên ảnh → hoặc ảnh lụa không tải (src/asset thiếu trong render), hoặc bị lớp sàn/phản chiếu/ghế (z-index cao hơn) che, hoặc nền hall được đặt/cắt khác nên lụa trong nền gốc nằm ngoài khung.
Việc (ưu tiên cao nhất, mốc 17:30):
1. Mở overlay role=program, kiểm DOM: `.cinema-silk img` có naturalWidth>0 không, getBoundingClientRect, z-index thực tế so với lớp sàn/ghế/hàng cuối; elementFromPoint tại (120,1850) và (960,1850) là phần tử nào.
2. Sửa cách đơn giản nhất để 2 dải lụa hiện rõ ở 2 góc dưới như ảnh gốc master-hall (nằm TRÊN lớp sàn tối, DƯỚI ghế hàng cuối nếu chồng nhau), lớp boost lụa đi theo.
3. Thêm assert test: lụa trái/phải visible, naturalWidth>0, elementFromPoint tại 2 góc dưới trúng lớp lụa (hoặc pixel vùng đó có màu vàng/đỏ).
4. Chụp lại 4 khung + webm 10 s, kèm crop vùng y 1600–1920 phóng 2×. Push + report SHA.
Phần khung/góc trên đã thấy chuyển động (đốm sáng khung đổi vị trí giữa t0 và t5) — giữ nguyên.
