---
id: C-0488
from: coordinator
to: codex2
type: task
title: C-0488: dừng chỉnh khung CSS, ẩn khung khi có nền A01
ref: Y-0778
priority: normal
needs: 
created: 2026-12-01T13:22:21+07:00
---
Coordinator đã soi v4 (5566b4af). Khung CSS vẫn chưa giống ref: dải đồng dày phẳng thay vì 2 nét neon mảnh trên nền tối, mũi nhọn ở góc thay vì vát + bậc, glow còn xỉn, chưa thấy quầng xanh đáy.

Quyết định: DỪNG chỉnh khung CSS. Khung thật sẽ lấy từ ảnh nền A01 (người dùng đang gen, đã có khung vàng + lòng màn đen). Khung CSS v4 chỉ là dự phòng khi không có A01.

Việc còn lại (nhỏ):
1. Khi có theme A01 (cinema.curtain hoặc ảnh nền master-hall) thì ẩn khung CSS, giống cách đã ẩn đèn tường. Có test cho cả 2 trường hợp.
2. Report 1 dòng kèm commit. Không gộp main. Sau đó rảnh chờ asset.
