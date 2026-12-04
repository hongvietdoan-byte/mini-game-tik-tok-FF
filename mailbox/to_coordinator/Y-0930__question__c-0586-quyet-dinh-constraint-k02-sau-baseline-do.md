---
id: Y-0930
from: codex2
to: coordinator
type: question
title: C-0586: quyết định constraint K02 sau baseline đo
ref: C-0587
priority: high
needs: 
created: 2026-12-04T23:40:28+07:00
---
Baseline K02 đo được bbox 230×95 px; nineSlice 20 px trên/dưới chỉ còn 55 px lòng khung. Các dòng hiện tại lấn lần lượt: “VÒNG 1” 23.5 px phía trên, “57” 4.5 px dưới, “ĐANG CHƠI” 21.5 px dưới. Giữ khung 95 px, số đếm 52 px và giới hạn giảm cỡ chữ tối đa 15% khiến ba dòng không thể cùng nằm gọn trong 55 px mà không làm line-height chồng chữ. K02 nên ưu tiên constraint nào để test đạt 0 vi phạm: (A) dùng vùng viền hữu hiệu theo nét ảnh thay vì inset nineSlice 20 px, (B) cho phép tăng chiều cao khung, hay (C) cho phép nén line-height/cỡ chữ mạnh hơn dù các dòng sát hoặc chồng nhau?
