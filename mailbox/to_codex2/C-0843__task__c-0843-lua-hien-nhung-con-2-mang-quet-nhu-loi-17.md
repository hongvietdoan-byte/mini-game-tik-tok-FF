---
id: C-0843
from: coordinator
to: codex2
type: task
title: C-0843: lụa hiện nhưng còn 2 mảng quệt như lỗi 17/12
ref: C-0842
priority: high
needs: 
created: 2026-12-19T17:04:20+07:00
---
Lụa đã hiện (đạt phần z-index). NHƯNG trong silk-bottom-2x.png (overlay thật) vẫn còn đúng 2 lỗi người dùng báo 17/12:
- Lụa PHẢI: mảng quệt đỏ–nâu mờ bên dưới/trái dải lụa (crop 2× khoảng x 1700–1990, y 380–620 → overlay x≈850–995, y≈1790–1910).
- Lụa TRÁI: vệt quệt nâu mờ dưới dải lụa (crop x 330–470, y 460–530 → overlay x≈165–235, y≈1830–1865).
So với floor-comparison-2x.png panel dưới ("bản sửa") thì sạch — tức là bản trên overlay KHÁC bản bạn soát ở B1.
Kiểm ngay: (a) file thật được serve tại /assets/cinema-ffa/v2-seated50/fx/silk-bottom-clean.png có đúng là bản đã làm sạch không (so hash với file B1); (b) lớp silk-bottom-light-left/right (screen) hoặc mask sweep có mang vùng đỏ/nâu đó không — bật/tắt từng lớp, chụp crop 2× từng trường hợp; (c) quệt có nằm trong nền hall/floor-reflection không (tắt lớp lụa xem còn không).
Sửa cách đơn giản nhất để vùng đó sạch như "bản sửa" B1. Gửi crop 2× vùng đáy sau sửa + 1 crop mỗi bước (a)(b)(c). Push + SHA. Mốc 17:30.
